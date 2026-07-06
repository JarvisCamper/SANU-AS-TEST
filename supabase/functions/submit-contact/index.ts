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
  const name = typeof b.name === "string" ? b.name.trim() : "";
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  const message = typeof b.message === "string" ? b.message.trim() : "";

  if (!name || name.length > 100) {
    return new Response(JSON.stringify({ error: "invalid_name" }), {
      status: 400, headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  if (!EMAIL_RE.test(email) || email.length > 255) {
    return new Response(JSON.stringify({ error: "invalid_email" }), {
      status: 400, headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  if (!message || message.length > 2000) {
    return new Response(JSON.stringify({ error: "invalid_message" }), {
      status: 400, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const admin = buildAdmin();
  const ipHash = await hashIp(getClientIp(req));
  if (await isRateLimited(admin, "submit-contact", ipHash, 5)) {
    return new Response(JSON.stringify({ error: "rate_limited" }), {
      status: 429, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const { error } = await admin.from("contact_messages").insert({ name, email, message });
  if (error) {
    console.error("submit-contact insert error:", error);
    return new Response(JSON.stringify({ error: "internal_error" }), {
      status: 500, headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200, headers: { ...cors, "Content-Type": "application/json" },
  });
});
