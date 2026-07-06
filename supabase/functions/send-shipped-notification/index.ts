/// <reference path="../deno-edge.d.ts" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { isSmtpConfigured, sendSmtpEmail as sharedSendSmtpEmail } from "../_shared/smtp.ts";
import { BRAND, wrapBrandedEmail } from "../_shared/email-brand.ts";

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
  const allowOrigin = isAllowedOrigin(origin) ? origin : "*";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  } as Record<string, string>;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

type ShippedOrderItem = {
  quantity: number;
  products: { name: string | null; image_url: string | null } | { name: string | null; image_url: string | null }[] | null;
};

function getProduct(item: ShippedOrderItem) {
  return Array.isArray(item.products) ? item.products[0] : item.products;
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

async function sendSmtpEmail(opts: { to: string; subject: string; html: string; text: string }) {
  await sharedSendSmtpEmail("send-shipped-notification", opts);
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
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

    const { orderId } = await req.json();
    if (!orderId || typeof orderId !== "string") {
      return new Response(JSON.stringify({ error: "invalid_order_id" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: order, error: orderError } = await admin
      .from("orders")
      .select("id, order_number, sale_number, customer_name, customer_email, status, order_items(quantity, products(name, image_url))")
      .eq("id", orderId)
      .single();

    if (orderError || !order) {
      return new Response(JSON.stringify({ error: "order_not_found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (order.status !== "shipped") {
      return new Response(JSON.stringify({ error: "order_not_shipped" }), {
        status: 409,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!isSmtpConfigured()) {
      console.error("SMTP secrets not fully configured");
      return new Response(JSON.stringify({ error: "email_not_configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const orderNumber = order.sale_number ? `SALG-${order.sale_number}` : "SALG-UNASSIGNED";
    const customerName = escapeHtml(order.customer_name);
    const items = ((order.order_items ?? []) as ShippedOrderItem[]).map((item) => {
      const product = getProduct(item);
      return {
        quantity: Number(item.quantity || 0),
        name: product?.name || "Produkt",
        imageUrl: product?.image_url || "",
      };
    });

    const itemsHtml = items
      .map((item) => {
        const imageHtml = item.imageUrl
          ? `<img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.name)}" width="72" height="72" style="width:72px;height:72px;object-fit:cover;border-radius:10px;border:1px solid #eee;margin-right:14px;" />`
          : "";

        return `
          <tr>
            <td style="padding:12px 0;border-bottom:1px solid #eee;">
              <div style="display:flex;align-items:center;">
                ${imageHtml}
                <div>
                  <p style="margin:0;font-size:15px;font-weight:700;color:#1a1a1a;">${escapeHtml(item.name)}</p>
                  <p style="margin:4px 0 0;font-size:14px;color:#666;">Antall: ${escapeHtml(item.quantity)}</p>
                </div>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    const itemsText = items.map((item) => `- ${item.name} x ${item.quantity}`).join("\n");
    const innerHtml = `
      <h1 style="margin:0 0 8px;font-size:24px;font-weight:800;color:${BRAND.text};text-align:center;">Ordren din er sendt!</h1>
      <p style="margin:0 0 18px;text-align:center;color:${BRAND.textMuted};">Hei ${customerName}, gode nyheter &mdash; pakken din er p&aring; vei.</p>

      <div style="background:${BRAND.pageBg};border:1px solid ${BRAND.border};border-radius:14px;padding:18px 20px;margin:0 0 22px;">
        <p style="margin:0 0 4px;color:${BRAND.textMuted};font-size:13px;text-transform:uppercase;letter-spacing:0.5px;">Ordrenummer</p>
        <p style="margin:0;font-weight:800;font-size:17px;color:${BRAND.text};word-break:break-all;">${escapeHtml(orderNumber)}</p>
      </div>

      ${itemsHtml ? `<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 22px;"><tbody>${itemsHtml}</tbody></table>` : ""}
      <p style="margin:28px 0 0;text-align:center;color:${BRAND.text};font-size:18px;font-weight:700;">Thank you for shopping at Sanu Norway.</p>
    `;
    const html = wrapBrandedEmail({
      preheader: `Ordren din ${orderNumber} er sendt`,
      innerHtml,
    });
    const text = `Hei ${order.customer_name},\n\nGode nyheter! Sanu-ordren din ${orderNumber} er nå sendt.${
      itemsText ? `\n\nProdukter:\n${itemsText}` : ""
    }\n\nTakk for at du handler hos Sanu Norway.`;

    await sendSmtpEmail({
      to: order.customer_email,
      subject: `Sanu-ordren din ${orderNumber} er sendt`,
      html,
      text,
    });

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("send-shipped-notification error:", error);
    return new Response(JSON.stringify({ error: "internal_error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
