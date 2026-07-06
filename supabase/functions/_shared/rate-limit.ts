// Shared helpers for public-form edge functions
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]!.trim();
  return req.headers.get("cf-connecting-ip") ?? "unknown";
}

export async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(ip + "|sanu-form-salt");
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Best-effort sliding-minute limiter backed by `public.public_form_rate_limit`.
 * The backend lacks dedicated rate-limit primitives, so this is intentionally
 * coarse: it only blocks the obvious abuse case. Returns true if blocked.
 */
export async function isRateLimited(
  admin: SupabaseClient,
  endpoint: string,
  ipHash: string,
  max: number,
  windowMs = 60_000,
): Promise<boolean> {
  const since = new Date(Date.now() - windowMs).toISOString();
  const { count } = await admin
    .from("public_form_rate_limit")
    .select("id", { count: "exact", head: true })
    .eq("endpoint", endpoint)
    .eq("ip_hash", ipHash)
    .gte("window_started_at", since);
  if ((count ?? 0) >= max) return true;
  await admin.from("public_form_rate_limit").insert({ endpoint, ip_hash: ipHash });
  return false;
}

export function buildAdmin(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}

const EXACT_ALLOWED_ORIGINS = new Set([
  "https://sanu.no",
  "https://www.sanu.no",
  "https://sanu-norway-friends.lovable.app",
]);

export function isAllowedOrigin(origin: string): boolean {
  if (!origin) return false;
  if (EXACT_ALLOWED_ORIGINS.has(origin)) return true;
  return (
    /^https:\/\/[a-z0-9-]+\.lovableproject\.com$/i.test(origin) ||
    /^https:\/\/[a-z0-9-]+\.lovable\.app$/i.test(origin)
  );
}

export function corsFor(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
  if (isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}
