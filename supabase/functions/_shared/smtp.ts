/// <reference path="../deno-edge.d.ts" />

// Shared Zoho SMTP sender. Critical behavior:
//   1. Direct SMTP only; no Railway, Resend, Lovable Email, or notify.sanu.no.
//   2. The success boundary is Zoho accepting the DATA payload with SMTP 250.
//   3. Never send/await SMTP QUIT or client.close() after success. Close the raw
//      socket synchronously so no background SMTP shutdown can cause HTTP 546.
//   4. The whole SMTP exchange is capped at 10 seconds by default.

const SMTP_HOST = Deno.env.get("SMTP_HOST");
const SMTP_PORT = Number.parseInt(Deno.env.get("SMTP_PORT") ?? "465", 10);
const SMTP_USERNAME = Deno.env.get("SMTP_USERNAME");
const SMTP_PASSWORD = Deno.env.get("SMTP_PASSWORD");
const SMTP_FROM_DEFAULT = Deno.env.get("SMTP_FROM") ?? Deno.env.get("EMAIL_FROM") ?? "Sanu AS <kontakt@sanu.no>";
const SMTP_TLS = (Deno.env.get("SMTP_TLS") ?? "true").toLowerCase() !== "false";
const SMTP_TIMEOUT_MS = Number.parseInt(Deno.env.get("SMTP_TIMEOUT_MS") ?? "10000", 10);

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  from?: string;
  attachments?: Array<{ filename: string; content: string; encoding: "base64" }>;
}

export interface SendEmailResult {
  success: true;
  elapsed_ms: number;
}

interface Address {
  display: string;
  email: string;
}

interface SmtpResponse {
  code: number;
  lines: string[];
}

class SmtpSession {
  private readonly encoder = new TextEncoder();
  private readonly decoder = new TextDecoder();
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private writer: WritableStreamDefaultWriter<Uint8Array>;
  private buffer = "";

  constructor(private conn: Deno.Conn) {
    this.reader = conn.readable.getReader();
    this.writer = conn.writable.getWriter();
  }

  releaseLocks() {
    try {
      this.reader.releaseLock();
    } catch (_) {
      // best effort before STARTTLS upgrade
    }
    try {
      this.writer.releaseLock();
    } catch (_) {
      // best effort before STARTTLS upgrade
    }
  }

  close() {
    try {
      this.conn.close();
    } catch (_) {
      // raw socket cleanup is best effort only
    }
  }

  private async readLine(): Promise<string> {
    while (true) {
      const lineEnd = this.buffer.indexOf("\n");
      if (lineEnd >= 0) {
        const line = this.buffer.slice(0, lineEnd + 1);
        this.buffer = this.buffer.slice(lineEnd + 1);
        return line.replace(/\r?\n$/, "");
      }

      const { value, done } = await this.reader.read();
      if (done) {
        if (this.buffer) {
          const remainder = this.buffer;
          this.buffer = "";
          return remainder;
        }
        throw new Error("smtp_connection_closed");
      }

      this.buffer += this.decoder.decode(value, { stream: true });
    }
  }

  async readResponse(): Promise<SmtpResponse> {
    const lines: string[] = [];
    let code = 0;

    while (true) {
      const line = await this.readLine();
      lines.push(line);

      const parsed = Number.parseInt(line.slice(0, 3), 10);
      if (Number.isFinite(parsed)) code = parsed;

      if (line.length < 4 || line[3] !== "-") {
        return { code, lines };
      }
    }
  }

  async expect(expectedCode: number, context: string): Promise<SmtpResponse> {
    const response = await this.readResponse();
    if (response.code !== expectedCode) {
      throw new Error(`smtp_${context}_failed:${response.code}`);
    }
    return response;
  }

  async command(command: string, expectedCode: number, context: string): Promise<SmtpResponse> {
    await this.writeRaw(`${command}\r\n`);
    return await this.expect(expectedCode, context);
  }

  async writeRaw(data: string) {
    await this.writer.write(this.encoder.encode(data));
  }
}

function logConfig(fn: string) {
  console.log(
    JSON.stringify({
      fn,
      event: "smtp_config",
      host: SMTP_HOST ?? null,
      port: Number.isFinite(SMTP_PORT) ? SMTP_PORT : null,
      tls: SMTP_TLS,
      username_present: Boolean(SMTP_USERNAME),
      username_domain: SMTP_USERNAME ? SMTP_USERNAME.split("@")[1] ?? null : null,
      password_present: Boolean(SMTP_PASSWORD),
      password_length: SMTP_PASSWORD ? SMTP_PASSWORD.length : 0,
      from: SMTP_FROM_DEFAULT,
      timeout_ms: SMTP_TIMEOUT_MS,
    }),
  );
}

export function isSmtpConfigured(): boolean {
  return Boolean(SMTP_HOST && Number.isInteger(SMTP_PORT) && SMTP_USERNAME && SMTP_PASSWORD && SMTP_FROM_DEFAULT);
}

function stripHeaderBreaks(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function base64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function wrapBase64(value: string): string {
  return value.replace(/.{1,76}/g, "$&\r\n").trimEnd();
}

function encodeHeader(value: string): string {
  const clean = stripHeaderBreaks(value);
  return /[^\x20-\x7E]/.test(clean) ? `=?UTF-8?B?${base64Utf8(clean)}?=` : clean;
}

function parseAddress(value: string): Address {
  const clean = stripHeaderBreaks(value);
  const match = clean.match(/^(.*?)<([^>]+)>$/);
  if (match) {
    return { display: match[1].trim().replace(/^"|"$/g, ""), email: match[2].trim() };
  }
  return { display: "", email: clean.trim() };
}

function formatAddressHeader(address: Address): string {
  return address.display ? `${encodeHeader(address.display)} <${address.email}>` : address.email;
}

function normalizeRecipients(to: string | string[]): Address[] {
  const values = Array.isArray(to) ? to : [to];
  return values
    .flatMap((value) => value.split(/[;,]/))
    .map((value) => parseAddress(value))
    .filter((address) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.email));
}

function uniqueBoundary(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
}

function buildMessage(opts: SendEmailOptions, fromAddress: Address, recipients: Address[]): string {
  const altBoundary = uniqueBoundary("sanu_alt");
  const mixedBoundary = uniqueBoundary("sanu_mixed");
  const attachments = opts.attachments ?? [];
  const headers = [
    `From: ${formatAddressHeader(fromAddress)}`,
    `To: ${recipients.map(formatAddressHeader).join(", ")}`,
    `Subject: ${encodeHeader(opts.subject)}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
  ];

  const alternativePart = [
    `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
    "",
    `--${altBoundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64(base64Utf8(opts.text)),
    `--${altBoundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64(base64Utf8(opts.html)),
    `--${altBoundary}--`,
  ];

  if (attachments.length === 0) {
    return [...headers, ...alternativePart].join("\r\n");
  }

  const attachmentParts = attachments.flatMap((attachment) => [
    `--${mixedBoundary}`,
    `Content-Type: application/octet-stream; name="${stripHeaderBreaks(attachment.filename)}"`,
    `Content-Disposition: attachment; filename="${stripHeaderBreaks(attachment.filename)}"`,
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64(attachment.content),
  ]);

  return [
    ...headers,
    `Content-Type: multipart/mixed; boundary="${mixedBoundary}"`,
    "",
    `--${mixedBoundary}`,
    ...alternativePart,
    ...attachmentParts,
    `--${mixedBoundary}--`,
  ].join("\r\n");
}

function dotStuff(message: string): string {
  const normalized = message.replace(/\r?\n/g, "\r\n");
  return normalized
    .split("\r\n")
    .map((line) => (line.startsWith(".") ? `.${line}` : line))
    .join("\r\n") + "\r\n.\r\n";
}

async function ehlo(session: SmtpSession): Promise<SmtpResponse> {
  return await session.command(`EHLO ${SMTP_HOST}`, 250, "ehlo");
}

async function sendRawSmtpEmail(fn: string, opts: SendEmailOptions): Promise<SendEmailResult> {
  if (!isSmtpConfigured()) {
    throw new Error("smtp_not_configured");
  }

  logConfig(fn);
  const startedAt = Date.now();
  const fromAddress = parseAddress(opts.from ?? SMTP_FROM_DEFAULT);
  const recipients = normalizeRecipients(opts.to);
  if (!fromAddress.email || recipients.length === 0) {
    throw new Error("smtp_invalid_addresses");
  }

  let conn: Deno.Conn | null = null;
  let session: SmtpSession | null = null;
  let timedOut = false;
  let timeoutId: number | undefined;

  const work = (async () => {
    conn = SMTP_TLS
      ? await Deno.connectTls({ hostname: SMTP_HOST!, port: SMTP_PORT })
      : await Deno.connect({ hostname: SMTP_HOST!, port: SMTP_PORT });
    session = new SmtpSession(conn);

    await session.expect(220, "banner");
    let ehloResponse = await ehlo(session);
    let secure = SMTP_TLS;

    if (!secure) {
      const supportsStartTls = ehloResponse.lines.some((line) => line.toUpperCase().includes("STARTTLS"));
      if (supportsStartTls) {
        await session.command("STARTTLS", 220, "starttls");
        session.releaseLocks();
        conn = await Deno.startTls(conn!, { hostname: SMTP_HOST! });
        session = new SmtpSession(conn);
        ehloResponse = await ehlo(session);
        secure = true;
      }
    }

    if (!secure) {
      throw new Error("smtp_secure_connection_required");
    }

    await session.command("AUTH LOGIN", 334, "auth");
    await session.command(base64Utf8(SMTP_USERNAME!), 334, "auth_username");
    await session.command(base64Utf8(SMTP_PASSWORD!), 235, "auth_password");
    await session.command(`MAIL FROM:<${fromAddress.email}>`, 250, "mail_from");

    for (const recipient of recipients) {
      await session.command(`RCPT TO:<${recipient.email}>`, 250, "rcpt_to");
    }

    await session.command("DATA", 354, "data");
    await session.writeRaw(dotStuff(buildMessage(opts, fromAddress, recipients)));
    await session.expect(250, "data_accepted");

    const elapsed_ms = Date.now() - startedAt;
    console.log(JSON.stringify({ fn, event: "smtp_sent", elapsed_ms }));
    return { success: true as const, elapsed_ms };
  })();

  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      timedOut = true;
      try {
        session?.close();
      } catch (_) {
        // best effort timeout cleanup
      }
      reject(new Error("smtp_timeout:send"));
    }, SMTP_TIMEOUT_MS);
  });

  try {
    return await Promise.race([work, timeout]);
  } catch (err) {
    const e = err instanceof Error ? err : new Error(String(err));
    console.error(
      JSON.stringify({
        fn,
        event: timedOut ? "smtp_timeout" : "smtp_error",
        name: e.name,
        message: e.message,
        elapsed_ms: Date.now() - startedAt,
      }),
    );
    throw err;
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
    // Synchronous raw socket close only. No SMTP QUIT / no awaited close.
    session?.close();
  }
}

/** Sends mail directly over Zoho SMTP. */
export async function sendSmtpEmail(fn: string, opts: SendEmailOptions): Promise<SendEmailResult> {
  return await sendRawSmtpEmail(fn, opts);
}