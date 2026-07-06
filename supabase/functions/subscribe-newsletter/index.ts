import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import {
  buildAdmin,
  corsFor,
  getClientIp,
  hashIp,
  isAllowedOrigin,
  isRateLimited,
} from "../_shared/rate-limit.ts";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

serve(async (req) => {
  const cors = corsFor(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405, headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  const origin = req.headers.get("origin") || "";
  if (!isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ error: "origin_not_allowed" }), {
      status: 403, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  let body: unknown;
  try { body = await req.json(); } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), {
      status: 400, headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  const b = (body ?? {}) as Record<string, unknown>;
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  const source = typeof b.source === "string" && b.source.length <= 64
    ? b.source : "footer";

  if (!EMAIL_RE.test(email) || email.length > 255) {
    return new Response(JSON.stringify({ error: "invalid_email" }), {
      status: 400, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const admin = buildAdmin();
  const ipHash = await hashIp(getClientIp(req));
  if (await isRateLimited(admin, "subscribe-newsletter", ipHash, 5)) {
    return new Response(JSON.stringify({ error: "rate_limited" }), {
      status: 429, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const { error } = await admin
    .from("newsletter_subscribers")
    .insert({ email, source });

  if (error) {
    if ((error as { code?: string }).code === "23505" || /duplicate|unique/i.test(error.message)) {
      return new Response(JSON.stringify({ ok: true, alreadySubscribed: true }), {
        status: 200, headers: { ...cors, "Content-Type": "application/json" },
      });
    }
    console.error("subscribe-newsletter insert error:", error);
    return new Response(JSON.stringify({ error: "internal_error" }), {
      status: 500, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200, headers: { ...cors, "Content-Type": "application/json" },
  });
});
