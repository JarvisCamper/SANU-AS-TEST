/// <reference path="../deno-edge.d.ts" />

import { sendSmtpEmail as sharedSendSmtpEmail } from "../_shared/smtp.ts";
import {
  buildAdmin,
  corsFor,
  getClientIp,
  hashIp,
  isAllowedOrigin,
  isRateLimited,
} from "../_shared/rate-limit.ts";
import { BRAND, wrapBrandedEmail, ctaButton } from "../_shared/email-brand.ts";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_REDIRECT_TO = "https://sanu.no/reset-password";

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getSafeRedirectTo(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_REDIRECT_TO;

  try {
    const url = new URL(value);
    const allowed =
      (url.protocol === "https:" && (url.hostname === "sanu.no" || url.hostname === "www.sanu.no")) ||
      (url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1"));

    return allowed && url.pathname === "/reset-password" ? url.toString() : DEFAULT_REDIRECT_TO;
  } catch {
    return DEFAULT_REDIRECT_TO;
  }
}

async function sendSmtpEmail(opts: { to: string; subject: string; html: string; text: string }) {
  await sharedSendSmtpEmail("send-password-reset", opts);
}

Deno.serve(async (req) => {
  const cors = corsFor(req);

  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const origin = req.headers.get("origin") || "";
  if (!isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ error: "origin_not_allowed" }), {
      status: 403,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const payload = (body ?? {}) as Record<string, unknown>;
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const redirectTo = getSafeRedirectTo(payload.redirectTo);

  if (!EMAIL_RE.test(email) || email.length > 255) {
    return new Response(JSON.stringify({ error: "invalid_email" }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const admin = buildAdmin();
  const ipHash = await hashIp(`${getClientIp(req)}|${email}`);
  if (await isRateLimited(admin, "send-password-reset", ipHash, 5)) {
    return new Response(JSON.stringify({ error: "rate_limited" }), {
      status: 429,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  try {
    const { data, error } = await admin.auth.admin.generateLink({
      type: "recovery",
      email,
      options: { redirectTo },
    });

    if (error) {
      console.warn("Password reset link generation failed:", error.message);
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const resetUrl = data.properties?.action_link;
    if (!resetUrl) throw new Error("missing_recovery_link");

    const safeEmail = escapeHtml(email);
    const innerHtml = `
      <h1 style="margin:0 0 12px;font-size:24px;font-weight:800;color:${BRAND.text};text-align:center;">Nullstill passordet ditt</h1>
      <p style="margin:0 0 14px;color:${BRAND.text};">Vi mottok en foresp&oslash;rsel om &aring; nullstille passordet for <strong>${safeEmail}</strong>.</p>
      <p style="margin:0 0 22px;color:${BRAND.text};">Klikk p&aring; knappen under for &aring; velge et nytt passord. Lenken er gyldig i kort tid.</p>
      <div style="text-align:center;margin:24px 0;">${ctaButton(resetUrl, "Nullstill passord")}</div>
      <p style="margin:24px 0 0;color:${BRAND.textMuted};font-size:13px;line-height:1.6;">Hvis du ikke ba om dette, kan du trygt ignorere denne e-posten &mdash; passordet ditt forblir uendret.</p>
    `;
    const html = wrapBrandedEmail({
      preheader: "Nullstill passordet ditt hos Sanu",
      innerHtml,
    });

    const text = `Nullstill passordet ditt

Vi mottok en forespørsel om å nullstille passordet for ${email}.

Åpne denne lenken for å velge et nytt passord:
${resetUrl}

Hvis du ikke ba om dette, kan du trygt ignorere denne e-posten.`;

    await sendSmtpEmail({
      to: email,
      subject: "Nullstill passordet ditt hos Sanu",
      html,
      text,
    });

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("send-password-reset error:", error);
    return new Response(JSON.stringify({ error: "email_send_failed" }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
