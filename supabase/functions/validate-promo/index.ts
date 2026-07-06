import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const EXACT_ALLOWED_ORIGINS = new Set([
  "https://sanu.no",
  "https://www.sanu.no",
  "https://sanu-norway-friends.lovable.app",
]);

function isAllowedOrigin(origin: string): boolean {
  if (!origin) return false;
  if (EXACT_ALLOWED_ORIGINS.has(origin)) return true;
  return (
    /^https:\/\/[a-z0-9-]+\.lovableproject\.com$/i.test(origin) ||
    /^https:\/\/[a-z0-9-]+\.lovable\.app$/i.test(origin)
  );
}

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
  if (isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

// In-memory rate limit (per cold-start instance — fine as a soft layer)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;
function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > RATE_LIMIT;
}

const REASON_MESSAGES: Record<string, string> = {
  invalid: "Ugyldig rabattkode",
  inactive: "Rabattkoden er ikke aktiv",
  expired: "Rabattkoden er utløpt",
  limit_reached: "Rabattkoden er brukt opp",
  min_order: "Minimumsbeløp ikke oppfylt",
  already_used: "Du har allerede brukt denne rabattkoden",
  not_owner: "Rabattkoden er knyttet til en annen e-post",
};

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 405,
    });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) {
    return new Response(JSON.stringify({ valid: false, reason: "rate_limited", message: "For mange forsøk. Prøv igjen om litt." }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 429,
    });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const code = typeof body?.code === "string" ? body.code : "";
    const subtotalRaw = body?.subtotal;
    const email = typeof body?.email === "string" ? body.email : null;

    const subtotal = Number.isFinite(Number(subtotalRaw)) ? Math.floor(Number(subtotalRaw)) : 0;
    if (!code.trim() || subtotal < 0) {
      return new Response(
        JSON.stringify({ valid: false, reason: "invalid", message: REASON_MESSAGES.invalid }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 },
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data, error } = await supabase.rpc("validate_promo_code", {
      _code: code,
      _subtotal: subtotal,
      _email: email,
    });

    if (error) {
      console.error("validate_promo_code RPC error:", error);
      return new Response(JSON.stringify({ valid: false, reason: "error", message: "Kunne ikke validere rabattkode." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }

    const result = (data ?? { valid: false, reason: "invalid" }) as Record<string, unknown>;
    if (!result.valid) {
      const reason = String(result.reason ?? "invalid");
      return new Response(
        JSON.stringify({ ...result, message: REASON_MESSAGES[reason] ?? REASON_MESSAGES.invalid }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 },
      );
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (err) {
    console.error("validate-promo error:", err);
    return new Response(JSON.stringify({ valid: false, reason: "error", message: "Serverfeil" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
