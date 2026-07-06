/// <reference path="../deno-edge.d.ts" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { sendSmtpEmail } from "../_shared/smtp.ts";
import { BRAND, escapeHtml, wrapBrandedEmail } from "../_shared/email-brand.ts";

const FROM_ADDRESS = Deno.env.get("EMAIL_FROM") ?? "Sanu AS <kontakt@sanu.no>";

const ALLOWED_ORIGINS = new Set([
  "https://sanu.no",
  "https://www.sanu.no",
  "https://sanu-norway-friends.lovable.app",
  "http://localhost:8080",
  "http://localhost:3000",
  "http://localhost:5173",
]);

const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/[a-z0-9-]+\.lovable\.app$/i,
  /^https:\/\/[a-z0-9-]+\.lovableproject\.com$/i,
  /^https:\/\/[a-z0-9-]+\.sandbox\.lovable\.dev$/i,
];

function isAllowedOrigin(origin: string): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return ALLOWED_ORIGIN_PATTERNS.some((re) => re.test(origin));
}

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";
  const requestedHeaders = req.headers.get("access-control-request-headers");
  const allowOrigin = origin && isAllowedOrigin(origin) ? origin : "*";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers":
      requestedHeaders ||
      "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  } as Record<string, string>;
}

function messageParagraphsHtml(message: string): string {
  return message
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map(
      (paragraph) =>
        `<p style="font-size:15px;line-height:1.7;color:${BRAND.text};margin:0 0 16px;">${escapeHtml(paragraph).replaceAll("\n", "<br>")}</p>`,
    )
    .join("");
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function runAfterResponse(label: string, promise: Promise<unknown>) {
  const tracked = promise.catch((error) => console.error(label, error));
  if (typeof EdgeRuntime !== "undefined" && typeof EdgeRuntime.waitUntil === "function") {
    EdgeRuntime.waitUntil(tracked);
  }
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: roleRows } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userData.user.id)
      .eq("role", "admin");

    if (!roleRows || roleRows.length === 0) {
      return new Response(JSON.stringify({ error: "forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { contactMessageId, message } = await req.json();
    if (!contactMessageId || typeof contactMessageId !== "string" || !message || typeof message !== "string") {
      return new Response(JSON.stringify({ error: "invalid_input" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const trimmedMessage = message.trim();
    if (!trimmedMessage || trimmedMessage.length > 5000) {
      return new Response(JSON.stringify({ error: "invalid_message" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: contactMessage, error: contactError } = await admin
      .from("contact_messages")
      .select("id, name, email")
      .eq("id", contactMessageId)
      .single();

    if (contactError || !contactMessage) {
      return new Response(JSON.stringify({ error: "message_not_found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const recipientEmail = String(contactMessage.email ?? "").trim();
    if (!isValidEmail(recipientEmail)) {
      return new Response(JSON.stringify({ error: "invalid_recipient" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const greetingName = String(contactMessage.name ?? "").trim();
    const greeting = greetingName
      ? `Hei ${escapeHtml(greetingName)},`
      : "Hei,";

    const innerHtml = [
      `<h1 style="margin:0 0 16px;font-size:22px;font-weight:800;color:${BRAND.text};text-align:center;">Takk for at du tok kontakt</h1>`,
      `<p style="margin:0 0 20px;color:${BRAND.text};font-size:15px;line-height:1.7;">${greeting}</p>`,
      messageParagraphsHtml(trimmedMessage),
      `<p style="margin:28px 0 0;color:${BRAND.textMuted};font-size:13px;line-height:1.6;">Vennlig hilsen,<br>Sanu Norway</p>`,
    ].join("");

    const html = wrapBrandedEmail({
      title: "Takk for at du tok kontakt med Sanu Norway",
      preheader: "Vi har mottatt meldingen din",
      innerHtml,
    });

    try {
      await sendSmtpEmail("send-contact-reply", {
        from: FROM_ADDRESS,
        to: recipientEmail,
        subject: "Takk for at du tok kontakt med Sanu Norway",
        html,
        text: trimmedMessage,
      });
    } catch (sendError) {
      console.error("SMTP send error:", sendError);
      const msg = sendError instanceof Error ? sendError.message : String(sendError);
      return new Response(JSON.stringify({ error: "email_send_failed", detail: msg }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    runAfterResponse(
      "contact_messages mark-read failed after send:",
      Promise.resolve(
        admin
          .from("contact_messages")
          .update({ read: true })
          .eq("id", contactMessageId),
      ).then(({ error: markReadError }: { error: unknown }) => {
        if (markReadError) console.error("contact_messages mark-read failed after send:", markReadError);
      }),
    );

    return new Response(JSON.stringify({ sent: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("send-contact-reply error:", error);
    const msg = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: "email_send_failed", detail: msg }), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
