/// <reference path="../deno-edge.d.ts" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { sendSmtpEmail } from "../_shared/smtp.ts";
import { BRAND, ctaButton, escapeHtml, wrapBrandedEmail } from "../_shared/email-brand.ts";

const FROM_ADDRESS = Deno.env.get("EMAIL_FROM") ?? "Sanu AS <kontakt@sanu.no>";

const ALLOWED_ORIGINS = ["https://sanu-norway-friends.lovable.app", "https://sanu.no", "https://www.sanu.no"];

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";

  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-trigger-secret, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };

  if (ALLOWED_ORIGINS.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

function runAfterResponse(label: string, promise: Promise<unknown>) {
  const tracked = promise.catch((error) => console.error(label, error));
  if (typeof EdgeRuntime !== "undefined" && typeof EdgeRuntime.waitUntil === "function") {
    EdgeRuntime.waitUntil(tracked);
  }
}

let cachedTriggerSecret: string | null = null;
async function getTriggerSecret(): Promise<string | null> {
  if (cachedTriggerSecret) return cachedTriggerSecret;
  const { data } = await supabaseAdmin
    .schema("vault")
    .from("decrypted_secrets")
    .select("decrypted_secret")
    .eq("name", "waitlist_trigger_secret")
    .maybeSingle();
  cachedTriggerSecret = (data as { decrypted_secret?: string } | null)?.decrypted_secret ?? null;
  return cachedTriggerSecret;
}

async function verifyAdmin(req: Request): Promise<boolean> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return false;
  const token = authHeader.slice("Bearer ".length);

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data?.user) return false;

  const { data: roleRow } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .eq("role", "admin")
    .maybeSingle();
  return !!roleRow;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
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

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);



  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Determine if this is an internal trigger call
  const providedSecret = req.headers.get("x-trigger-secret");
  let internal = false;
  if (providedSecret) {
    const expected = await getTriggerSecret();
    if (expected && providedSecret === expected) {
      internal = true;
    } else {
      return new Response(JSON.stringify({ error: "Invalid trigger secret" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  }

  // External calls must be authenticated as admin
  if (!internal) {
    const isAdmin = await verifyAdmin(req);
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  }

  try {
    const { email, productName, waitlistId, message } = await req.json();

    if (!email || !productName) {
      return new Response(JSON.stringify({ error: "Missing email or productName" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (
      typeof email !== "string" ||
      typeof productName !== "string" ||
      (message !== undefined && typeof message !== "string") ||
      (waitlistId !== undefined && typeof waitlistId !== "string")
    ) {
      return new Response(JSON.stringify({ error: "Invalid input types" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const trimmedEmail = email.trim();
    const trimmedProductName = productName.trim();

    if (!isValidEmail(trimmedEmail)) {
      return new Response(JSON.stringify({ error: "Invalid email address" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!trimmedProductName) {
      return new Response(JSON.stringify({ error: "Invalid productName" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const safeProductName = escapeHtml(trimmedProductName);
    const trimmedMessage = typeof message === "string" ? message.trim() : "";
    const bodyHtml = trimmedMessage
      ? messageParagraphsHtml(trimmedMessage)
      : `<p style="margin:0 0 16px;color:${BRAND.text};font-size:15px;line-height:1.7;text-align:center;"><strong>${safeProductName}</strong> er n&aring; tilgjengelig igjen hos Sanu Norway.</p>`;

    const innerHtml = [
      `<h1 style="margin:0 0 16px;font-size:22px;font-weight:800;color:${BRAND.text};text-align:center;">P&aring; lager igjen</h1>`,
      bodyHtml,
      `<div style="text-align:center;margin:24px 0 8px;">${ctaButton("https://sanu.no/produkter", "Se produktet")}</div>`,
      `<p style="margin:24px 0 0;color:${BRAND.textMuted};font-size:12px;line-height:1.6;text-align:center;">Du mottar denne e-posten fordi du meldte deg p&aring; ventelisten hos Sanu Norway.</p>`,
    ].join("");

    const emailHtml = wrapBrandedEmail({
      title: `${trimmedProductName} er tilgjengelig igjen`,
      preheader: `${trimmedProductName} er p&aring; lager igjen`,
      innerHtml,
    });

    const emailText = trimmedMessage
      ? trimmedMessage
      : `${trimmedProductName} er nå tilgjengelig igjen hos Sanu Norway. Se produktet: https://sanu.no/produkter`;

    try {
      await sendSmtpEmail("send-waitlist-notification", {
        from: FROM_ADDRESS,
        to: trimmedEmail,
        subject: `${trimmedProductName} er tilgjengelig igjen hos Sanu Norway`,
        html: emailHtml,
        text: emailText,
      });
    } catch (sendError) {
      console.error("SMTP send error:", sendError);
      const msg = sendError instanceof Error ? sendError.message : String(sendError);
      return new Response(JSON.stringify({ error: "email_send_failed", detail: msg }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (waitlistId) {
      runAfterResponse(
        "Waitlist row update failed after send:",
        Promise.resolve(
          supabaseAdmin
            .from("waitlist")
            .update({ notified: true, status: "notified", notified_at: new Date().toISOString() })
            .eq("id", waitlistId)
            .eq("email", trimmedEmail),
        ).then(({ error: updateError }: { error: unknown }) => {
          if (updateError) console.error("Waitlist row update failed after send:", updateError);
        }),
      );
    }

    return new Response(JSON.stringify({ sent: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Waitlist notification error:", error);

    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
