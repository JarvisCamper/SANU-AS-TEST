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
import { BRAND, compactEmailHtml, ctaButton, escapeHtml, promoCodeBox, wrapBrandedEmail } from "../_shared/email-brand.ts";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function sendSmtpEmail(opts: { to: string; subject: string; html: string; text: string }) {
  await sharedSendSmtpEmail("send-signup-discount", { ...opts, html: compactEmailHtml(opts.html) });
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
  const userId = typeof payload.userId === "string" ? payload.userId.trim() : "";
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";

  if (!userId || !EMAIL_RE.test(email) || email.length > 255) {
    return new Response(JSON.stringify({ error: "invalid_request" }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const admin = buildAdmin();
  const ipHash = await hashIp(`${getClientIp(req)}|${email}`);
  if (await isRateLimited(admin, "send-signup-discount", ipHash, 5)) {
    return new Response(JSON.stringify({ error: "rate_limited" }), {
      status: 429,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  try {
    const { data: profile, error } = await admin
      .from("profiles")
      .select("full_name, email, signup_discount_code")
      .eq("user_id", userId)
      .eq("email", email)
      .maybeSingle();

    if (error) throw error;

    const code =
      typeof profile?.signup_discount_code === "string" ? profile.signup_discount_code.trim().toUpperCase() : "";

    if (!profile || !code) {
      return new Response(JSON.stringify({ success: true, sent: false }), {
        status: 200,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const name = typeof profile.full_name === "string" ? profile.full_name.trim() : "";
    const greeting = name ? `Hei ${escapeHtml(name)}` : "Hei";
    const safeCode = escapeHtml(code);
    const innerHtml = [
      `<h1 style="margin:0 0 12px;font-size:24px;font-weight:800;color:${BRAND.text};text-align:center;">Velkommen til Sanu!</h1>`,
      `<p style="margin:0 0 18px;color:${BRAND.text};text-align:center;">${greeting}, takk for at du opprettet konto hos oss.</p>`,
      `<p style="margin:0 0 18px;color:${BRAND.text};text-align:center;">Her er rabattkoden din for <strong>10% p&aring; ditt neste kj&oslash;p</strong>:</p>`,
      promoCodeBox(safeCode),
      `<div style="text-align:center;margin:0 0 8px;">${ctaButton("https://sanu.no/produkter", "Handle hos Sanu")}</div>`,
      `<p style="margin:24px 0 0;color:${BRAND.textMuted};font-size:13px;line-height:1.6;text-align:center;">Koden kan brukes &eacute;n gang og er knyttet til e-postadressen din.</p>`,
    ].join("");
    const html = wrapBrandedEmail({
      title: "Velkommen til Sanu - din rabattkode",
      preheader: "Din velkomstrabatt er klar",
      innerHtml,
    });

    const text = `${name ? `Hei ${name}` : "Hei"},

Takk for at du opprettet konto hos Sanu.

Her er rabattkoden din for 10% på ditt neste kjøp:
${code}

Handle hos Sanu: https://sanu.no/produkter

Koden kan brukes én gang og er knyttet til e-postadressen din.`;

    await sendSmtpEmail({
      to: email,
      subject: "Velkommen til Sanu - din rabattkode",
      html,
      text,
    });

    return new Response(JSON.stringify({ success: true, sent: true }), {
      status: 200,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("send-signup-discount error:", error);
    return new Response(JSON.stringify({ error: "email_send_failed" }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
