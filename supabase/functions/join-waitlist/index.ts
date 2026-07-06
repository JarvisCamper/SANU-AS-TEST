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
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  const productId = typeof b.product_id === "string" ? b.product_id.trim() : "";
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";

  if (!UUID_RE.test(productId)) {
    return new Response(JSON.stringify({ error: "invalid_product" }), {
      status: 400, headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  if (!EMAIL_RE.test(email) || email.length > 255) {
    return new Response(JSON.stringify({ error: "invalid_email" }), {
      status: 400, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const admin = buildAdmin();

  // Validate the product exists & is published
  const { data: product, error: prodErr } = await admin
    .from("products").select("id").eq("id", productId).eq("published", true).maybeSingle();
  if (prodErr || !product) {
    return new Response(JSON.stringify({ error: "invalid_product" }), {
      status: 400, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const ipHash = await hashIp(getClientIp(req));
  if (await isRateLimited(admin, "join-waitlist", ipHash, 5)) {
    return new Response(JSON.stringify({ error: "rate_limited" }), {
      status: 429, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const { error } = await admin.from("waitlist").insert({ product_id: productId, email });
  if (error) {
    // Unique violation = already on the list -> idempotent success
    if ((error as { code?: string }).code === "23505") {
      return new Response(JSON.stringify({ ok: true, alreadyOnList: true }), {
        status: 200, headers: { ...cors, "Content-Type": "application/json" },
      });
    }
    console.error("join-waitlist insert error:", error);
    return new Response(JSON.stringify({ error: "internal_error" }), {
      status: 500, headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200, headers: { ...cors, "Content-Type": "application/json" },
  });
});
