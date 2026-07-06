// deno-lint-ignore-file no-import-prefix
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { sendSmtpEmail as sharedSendSmtpEmail } from "../_shared/smtp.ts";
import { jsPDF } from "npm:jspdf@2.5.2";
import { BRAND, wrapBrandedEmail } from "../_shared/email-brand.ts";


const ALLOWED_ORIGINS = ["https://sanu-norway-friends.lovable.app", "https://sanu.no", "https://www.sanu.no"];

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function isAuthorizedInternalRequest(req: Request): boolean {
  const authHeader = req.headers.get("authorization");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!authHeader || !serviceRoleKey) return false;

  return authHeader === `Bearer ${serviceRoleKey}`;
}

const COMPANY = {
  name: "Sanu AS",
  orgNr: "936 706 525",
  email: "sanu.as.no@gmail.com",
  address: "Geitmyrsveien 73D, 0455 Oslo, Norway",
};

const FIKEN_EMAIL = "sanu-as@bilag.fiken.no";
const EXTRA_RECIPIENTS = ["fauskeconsulting@gmail.com"];
const SMTP_HOST = Deno.env.get("SMTP_HOST");
const SMTP_PORT = Number.parseInt(Deno.env.get("SMTP_PORT") ?? "465", 10);
const SMTP_USERNAME = Deno.env.get("SMTP_USERNAME");
const SMTP_PASSWORD = Deno.env.get("SMTP_PASSWORD");
const SMTP_FROM = Deno.env.get("SMTP_FROM") ?? "Sanu Norway <sanu.as.no@gmail.com>";
const SMTP_TLS = (Deno.env.get("SMTP_TLS") ?? "true").toLowerCase() !== "false";

type OrderRecord = {
  id: string;
  order_number?: string | null;
  sale_number?: number | null;
  created_at: string;
  customer_name: string;
  customer_email: string;
  customer_phone?: string | null;
  customer_address?: string | null;
  customer_zip?: string | null;
  customer_city?: string | null;
  shipping_name?: string | null;
  shipping_address?: string | null;
  shipping_zip?: string | null;
  shipping_city?: string | null;
  billing_same_as_shipping?: boolean | null;
  billing_name?: string | null;
  billing_address?: string | null;
  billing_zip?: string | null;
  billing_city?: string | null;
  billing_phone?: string | null;
  total?: number | null;
  discount_amount?: number | null;
  promo_code?: string | null;
  is_gift?: boolean | null;
  gift_message?: string | null;
  gift_fee?: number | null;
  delivery_method?: string | null;
  stripe_session_id?: string | null;
  status?: string | null;
};

type OrderItemRecord = {
  quantity: number;
  price: number;
  product_id: string | null;
  product_name?: string | null;
  products: { name: string } | { name: string }[] | null;
};

function formatKr(value: number | null | undefined): string {
  return `${Math.round(Number(value || 0))} kr`;
}

function formatOrderNumber(order: OrderRecord): string {
  return order.sale_number ? `SALG-${order.sale_number}` : "SALG-UNASSIGNED";
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendSmtpEmail(opts: {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  attachments?: Array<{ filename: string; content: string; encoding: "base64" }>;
}) {
  await sharedSendSmtpEmail("send-order-confirmation", { ...opts, from: SMTP_FROM });
}

function isNonEmptyString(value: string | null | undefined): value is string {
  return typeof value === "string" && value.length > 0;
}

function getSubtotal(orderItems: OrderItemRecord[]): number {
  return orderItems.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0);
}

function getShippingFee(order: OrderRecord, orderItems: OrderItemRecord[]): number {
  const subtotal = getSubtotal(orderItems);
  const discount = Number(order.discount_amount || 0);
  const giftFee = Number(order.gift_fee || 0);
  const total = Number(order.total || 0);

  return Math.max(total - (subtotal - discount + giftFee), 0);
}

function getDeliveryLabel(order: OrderRecord): string {
  return order.delivery_method === "pickup" ? "Henting i butikk" : "Levering";
}

function getDeliveryHeading(order: OrderRecord): string {
  return order.delivery_method === "pickup" ? "Henting" : "Levering";
}

function getDeliveryAddress(order: OrderRecord): string[] {
  if (order.delivery_method === "pickup") {
    return [
      "Du har valgt henting i butikk.",
      "Butikkens adresse er:",
      "Takk for at du valgte Sanu.",
    ];
  }

  return [
    order.shipping_name || order.customer_name,
    order.shipping_address || order.customer_address,
    `${order.shipping_zip || order.customer_zip || ""} ${order.shipping_city || order.customer_city || ""}`.trim(),
  ].filter(isNonEmptyString);
}

function getBillingAddress(order: OrderRecord): string[] {
  if (order.billing_same_as_shipping !== false) {
    return ["Samme som leveringsadresse"];
  }

  return [
    order.billing_name,
    order.billing_address,
    `${order.billing_zip || ""} ${order.billing_city || ""}`.trim(),
    order.billing_phone ? `Telefon: ${order.billing_phone}` : "",
  ].filter(isNonEmptyString);
}

function htmlAddress(lines: string[]): string {
  return lines.map((line) => escapeHtml(line)).join("<br>");
}

function getProductName(item: OrderItemRecord): string {
  if (Array.isArray(item.products)) {
    return item.products[0]?.name || "Produkt";
  }

  return item.products?.name || item.product_name || "Produkt";
}

function generateReceiptPdf(order: OrderRecord, orderItems: OrderItemRecord[]): string {
  const doc = new jsPDF();
  const pw = doc.internal.pageSize.getWidth();
  let y = 20;

  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text("Salgskvittering", 14, y);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(COMPANY.name, pw - 14, y, { align: "right" });
  y += 6;
  doc.text(`Org.nr: ${COMPANY.orgNr}`, pw - 14, y, { align: "right" });
  y += 5;
  doc.text(COMPANY.address, pw - 14, y, { align: "right" });

  y += 4;
  doc.setFontSize(10);
  const orderNum = formatOrderNumber(order);
  doc.text(`Ordrenr: ${orderNum}`, 14, y);

  y += 12;
  doc.setDrawColor(200);
  doc.line(14, y, pw - 14, y);
  y += 10;

  doc.setFont("helvetica", "bold");
  doc.text("Salgsdato", 14, y);
  doc.text("Kunde", pw / 2, y);
  y += 6;

  doc.setFont("helvetica", "normal");
  const dateStr = new Date(order.created_at).toLocaleDateString("nb-NO", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  doc.text(dateStr, 14, y);
  doc.text(new Date(order.created_at).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" }), 14, y + 5);
  doc.text(order.customer_name, pw / 2, y);
  y += 5;
  doc.text(order.customer_email, pw / 2, y);
  if (order.customer_address) {
    doc.text(order.customer_address, pw / 2, y + 5);
    doc.text(`${order.customer_zip || ""} ${order.customer_city || ""}`.trim(), pw / 2, y + 10);
    y += 10;
  }
  y += 5;

  if (order.customer_phone) {
    doc.text(order.customer_phone, pw / 2, y);
    y += 5;
  }

  y += 5;
  doc.line(14, y, pw - 14, y);
  y += 10;

  doc.setFont("helvetica", "bold");
  doc.text("Vare", 14, y);
  doc.text("Antall", 110, y, { align: "center" });
  doc.text("Pris", 145, y, { align: "right" });
  doc.text("Sum", pw - 14, y, { align: "right" });
  y += 3;
  doc.line(14, y, pw - 14, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  for (const item of orderItems) {
    const name = getProductName(item);
    doc.text(name, 14, y);
    doc.text(String(item.quantity), 110, y, { align: "center" });
    doc.text(formatKr(item.price), 145, y, { align: "right" });
    doc.text(formatKr(item.price * item.quantity), pw - 14, y, { align: "right" });
    y += 7;
  }

  const total = Number(order.total || 0);
  const discount = Number(order.discount_amount || 0);
  const giftFee = Number(order.gift_fee || 0);
  const shippingFee = getShippingFee(order, orderItems);

  y += 3;
  doc.line(14, y, pw - 14, y);
  y += 10;

  if (discount > 0) {
    doc.text("Rabatt", 14, y);
    doc.text(`-${formatKr(discount)}`, pw - 14, y, { align: "right" });
    y += 6;
  }

  if (shippingFee > 0) {
    doc.text("Frakt", 14, y);
    doc.text(formatKr(shippingFee), pw - 14, y, { align: "right" });
    y += 6;
  }

  if (giftFee > 0) {
    doc.text("Gavepakking", 14, y);
    doc.text(formatKr(giftFee), pw - 14, y, { align: "right" });
    y += 6;
  }

  doc.line(14, y, pw - 14, y);
  y += 8;

  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("Totalt", 14, y);
doc.text(formatKr(total), pw - 14, y, { align: "right" });
  y += 7;
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text("Ikke mva-pliktig omsetning / Sale not subject to VAT", 14, y);
  y += 5;
  y += 12;

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(getDeliveryHeading(order), 14, y);
  doc.text("Fakturaadresse", pw / 2, y);
  y += 6;

  doc.setFont("helvetica", "normal");
  const deliveryLines = getDeliveryAddress(order);
  const billingLines = getBillingAddress(order);
  const addressRows = Math.max(deliveryLines.length, billingLines.length);
  for (let i = 0; i < addressRows; i++) {
    if (deliveryLines[i]) doc.text(deliveryLines[i], 14, y);
    if (billingLines[i]) doc.text(billingLines[i], pw / 2, y);
    y += 5;
  }

  if (order.is_gift) {
    y += 5;
    doc.setFont("helvetica", "bold");
    doc.text("Gave", 14, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.text("Denne ordren er markert som gave.", 14, y);
    y += 5;
    if (order.gift_message) {
      const giftLines = doc.splitTextToSize(`Gavehilsen: ${order.gift_message}`, pw - 28);
      doc.text(giftLines, 14, y);
      y += giftLines.length * 5;
    }
  }

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(120);
  const paymentMethod = order.stripe_session_id ? "Stripe (kort)" : "Vipps";
  doc.text(`Betalingsmåte: ${paymentMethod}`, 14, y);
  y += 4;
  doc.text(`Status: ${order.status === "paid" ? "Betalt" : order.status}`, 14, y);
  y += 4;

  if (order.stripe_session_id) {
    doc.text(`Stripe-referanse: ${order.stripe_session_id.slice(0, 20)}...`, 14, y);
    y += 4;
  }

  y += 4;
  doc.text("Denne kvitteringen er et salgsdokument jf. bokføringsloven § 10.", 14, y);

  return doc.output("datauristring").split(",")[1];
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 405,
    });
  }

  if (!isAuthorizedInternalRequest(req)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 401,
    });
  }

  try {
    const { order_id } = await req.json();

    if (!order_id) {
      return new Response(JSON.stringify({ error: "Missing order_id" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data: order, error: orderErr } = await supabaseAdmin.from("orders").select("*").eq("id", order_id).single();

    if (orderErr || !order) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 404,
      });
    }

    const { data: orderItems, error: orderItemsError } = await supabaseAdmin
      .from("order_items")
      .select("quantity, price, product_id, product_name, products(name)")
      .eq("order_id", order_id);

    if (orderItemsError) {
      throw orderItemsError;
    }

    const typedOrder = order as OrderRecord;
    const items = (orderItems || []) as OrderItemRecord[];
    const orderNum = formatOrderNumber(typedOrder);
    const issuedAt = new Date(typedOrder.created_at);
    const saleDate = issuedAt.toLocaleDateString("nb-NO", { timeZone: "Europe/Oslo" });
    const saleTime = issuedAt.toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" });
    const subtotal = getSubtotal(items);
    const discount = Number(typedOrder.discount_amount || 0);
    const giftFee = Number(typedOrder.gift_fee || 0);
    const shippingFee = getShippingFee(typedOrder, items);

// Freeze the accounting copy before sending.  The unique order_id and
    // sale_number constraints make retries idempotent and prevent duplicates.
    const documentSnapshot = {
      document_number: orderNum,
      issued_at: typedOrder.created_at,
      business: COMPANY,
      customer: {
        name: typedOrder.customer_name,
        email: typedOrder.customer_email,
        address: [typedOrder.customer_address, `${typedOrder.customer_zip || ""} ${typedOrder.customer_city || ""}`.trim()].filter(Boolean),
      },
      items: items.map((item) => ({ description: getProductName(item), quantity: item.quantity, unit_price: item.price })),
      total: typedOrder.total,
      vat_status: "Ikke mva-pliktig omsetning / Sale not subject to VAT",
      delivery_method: typedOrder.delivery_method,
    };
    const { error: documentError } = await supabaseAdmin.from("sales_documents").upsert({
      order_id: typedOrder.id,
      document_number: typedOrder.sale_number,
      issued_at: typedOrder.created_at,
      document_snapshot: documentSnapshot,
    }, { onConflict: "order_id", ignoreDuplicates: true });
    if (documentError) throw documentError;

    let pdfBase64: string | null = null;
    try {
      pdfBase64 = generateReceiptPdf(typedOrder, items);
    } catch (pdfError) {
      console.error("Receipt PDF generation failed; sending confirmation email without attachment:", pdfError);
    }

    const itemsHtml = items
      .map((item) => {
        const name = escapeHtml(getProductName(item));
        return `<tr>
          <td style="padding:10px 0;border-bottom:1px solid #eee;">${name}</td>
          <td style="padding:10px 0;border-bottom:1px solid #eee;text-align:center;">${escapeHtml(item.quantity)}</td>
          <td style="padding:10px 0;border-bottom:1px solid #eee;text-align:right;">${formatKr(item.price * item.quantity)}</td>
        </tr>`;
      })
      .join("");
    const itemsText = items
      .map((item) => `- ${getProductName(item)} x ${item.quantity}: ${formatKr(item.price * item.quantity)}`)
      .join("\n");

    const summaryRows = [
      `<tr>
        <td style="padding:4px 0;color:#666;">Delsum</td>
        <td style="padding:4px 0;text-align:right;">${formatKr(subtotal)}</td>
      </tr>`,
      discount > 0
        ? `<tr>
          <td style="padding:4px 0;color:#666;">Rabatt${typedOrder.promo_code ? ` (${escapeHtml(typedOrder.promo_code)})` : ""}</td>
          <td style="padding:4px 0;text-align:right;">-${formatKr(discount)}</td>
        </tr>`
        : "",
      giftFee > 0
        ? `<tr>
          <td style="padding:4px 0;color:#666;">Gavepakking</td>
          <td style="padding:4px 0;text-align:right;">${formatKr(giftFee)}</td>
        </tr>`
        : "",
      `<tr>
        <td style="padding:4px 0;color:#666;">Frakt</td>
        <td style="padding:4px 0;text-align:right;color:${shippingFee > 0 ? "#1a1a1a" : "#1f5f8b"};font-weight:600;">${shippingFee > 0 ? formatKr(shippingFee) : "Gratis"}</td>
      </tr>`,
    ].join("");

    const innerHtml = `
      <h1 style="margin:0 0 8px;color:${BRAND.text};font-size:24px;font-weight:800;text-align:center;">Salgskvittering</h1>
      <p style="margin:0 0 24px;color:${BRAND.textMuted};text-align:center;">Dette er salgsdokumentet for bestillingen din.</p>

      <div style="background:${BRAND.pageBg};border:1px solid ${BRAND.border};border-radius:14px;padding:18px 20px;margin:0 0 22px;">
        <p style="margin:0 0 4px;color:${BRAND.textMuted};font-size:13px;text-transform:uppercase;letter-spacing:0.5px;">Ordrenummer</p>
        <p style="margin:0;font-weight:800;font-size:17px;color:${BRAND.text};word-break:break-all;">${orderNum}</p>
        <p style="margin:8px 0 0;color:${BRAND.textMuted};font-size:14px;">Salgsdato: ${saleDate} kl. ${saleTime}</p>
        <p style="margin:4px 0 0;color:${BRAND.textMuted};font-size:14px;">${getDeliveryLabel(typedOrder)}</p>
      </div>

<div style="background:${BRAND.pageBg};border:1px solid ${BRAND.border};border-radius:14px;padding:18px 20px;margin:0 0 22px;font-size:14px;line-height:1.6;">
        <strong>${COMPANY.name}</strong><br>Org.nr: ${COMPANY.orgNr}<br>${COMPANY.address}<br><br>
        <strong>Kunde:</strong> ${escapeHtml(typedOrder.customer_name)}<br>${htmlAddress([typedOrder.customer_address, `${typedOrder.customer_zip || ""} ${typedOrder.customer_city || ""}`.trim()].filter(isNonEmptyString))}
      </div>

      <table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 22px;">
        <thead>
          <tr style="border-bottom:2px solid ${BRAND.border};">
            <th style="padding:8px 0;text-align:left;font-size:13px;color:${BRAND.textMuted};text-transform:uppercase;letter-spacing:0.5px;">Produkt</th>
            <th style="padding:8px 0;text-align:center;font-size:13px;color:${BRAND.textMuted};text-transform:uppercase;letter-spacing:0.5px;">Antall</th>
            <th style="padding:8px 0;text-align:right;font-size:13px;color:${BRAND.textMuted};text-transform:uppercase;letter-spacing:0.5px;">Pris</th>
          </tr>
        </thead>
        <tbody>${itemsHtml}</tbody>
      </table>

      <table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 8px;font-size:14px;">
        <tbody>
          ${summaryRows}
          <tr>
            <td style="padding:14px 0 4px;border-top:2px solid ${BRAND.border};font-size:18px;font-weight:800;color:${BRAND.text};">Totalt</td>
            <td style="padding:14px 0 4px;border-top:2px solid ${BRAND.border};text-align:right;font-size:18px;font-weight:800;color:${BRAND.text};">${formatKr(typedOrder.total)}</td>
          </tr>
        </tbody>
      </table>

${typedOrder.delivery_method === "pickup" ? `<div style="background:#fff4f1;border:1px solid ${BRAND.accent};border-radius:14px;padding:18px 20px;margin:22px 0 14px;">
        <p style="margin:0 0 8px;font-weight:700;font-size:14px;color:${BRAND.text};">Henting bekreftet</p>
        <p style="margin:0;color:${BRAND.textMuted};font-size:14px;line-height:1.6;">Henteadresse: ${COMPANY.address}<br>Vi kontakter deg n�r bestillingen er klar for henting.</p>
      </div>` : ""}

      <div style="background:${BRAND.pageBg};border:1px solid ${BRAND.border};border-radius:14px;padding:18px 20px;margin:22px 0 14px;">
        <p style="margin:0 0 8px;font-weight:700;font-size:14px;color:${BRAND.text};">${getDeliveryHeading(typedOrder)}</p>
        <p style="margin:0;color:${BRAND.textMuted};font-size:14px;line-height:1.6;">${htmlAddress(getDeliveryAddress(typedOrder))}</p>
      </div>

      <div style="background:${BRAND.pageBg};border:1px solid ${BRAND.border};border-radius:14px;padding:18px 20px;margin:0 0 22px;">
        <p style="margin:0 0 8px;font-weight:700;font-size:14px;color:${BRAND.text};">Fakturaadresse</p>
        <p style="margin:0;color:${BRAND.textMuted};font-size:14px;line-height:1.6;">${htmlAddress(getBillingAddress(typedOrder))}</p>
      </div>

      ${typedOrder.is_gift ? `<div style="background:#fff4f1;border:1px solid ${BRAND.accent};border-radius:14px;padding:18px 20px;margin:0 0 22px;">
        <p style="margin:0 0 6px;font-weight:700;font-size:14px;color:${BRAND.text};">Gave</p>
        <p style="margin:0;color:${BRAND.text};font-size:14px;">Denne ordren er markert som gave.${typedOrder.gift_message ? `<br><strong>Gavehilsen:</strong> ${escapeHtml(typedOrder.gift_message)}` : ""}</p>
      </div>` : ""}

      <p style="text-align:center;color:${BRAND.textMuted};font-size:12px;margin:8px 0 0;">Ikke mva-pliktig omsetning / Sale not subject to VAT</p>

      <p style="text-align:center;color:${BRAND.textMuted};font-size:12px;margin:24px 0 0;">
        Har du sp&oslash;rsm&aring;l? Svar p&aring; denne e-posten eller kontakt ${COMPANY.email}.
      </p>
    `;

    const html = wrapBrandedEmail({
      preheader: `Ordrebekreftelse ${orderNum} fra Sanu Norway`,
      innerHtml,
    });


    const filename = `kvittering-${orderNum}.pdf`;
    const attachments = pdfBase64 ? [{ filename, content: pdfBase64, encoding: "base64" as const }] : undefined;
    const customerText = `Takk for bestillingen!

Takk for at du kjopte produktene vare. Vi har mottatt bestillingen din ${orderNum} og gjor den klar.

Dette har du kjopt:
${itemsText || "- Ingen varer funnet"}

Totalt: ${formatKr(typedOrder.total)}

Har du sporsmal, kontakt ${COMPANY.email}.`;

    const compactHtml = html.replace(/>\s+</g, "><").trim();

    await sendSmtpEmail({
      to: typedOrder.customer_email,
      subject: `Salgskvittering - ${orderNum}`,
      html: compactHtml,
      text: customerText,
      attachments,
    });

    try {
      await sendSmtpEmail({
        to: [FIKEN_EMAIL, ...EXTRA_RECIPIENTS],
        subject: `Salgskvittering ${orderNum} - ${typedOrder.customer_name}`,
        html: `<p>Salgskvittering ${orderNum} for ${escapeHtml(typedOrder.customer_name)}.</p>`,
        text: `Salgskvittering ${orderNum} for ${typedOrder.customer_name}.`,
        attachments,
      });
    } catch (copyError) {
      console.error("Internal receipt email failed after customer confirmation was sent:", copyError);
    }

    return new Response(JSON.stringify({ success: true, order_number: orderNum }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Email error:", error);

    return new Response(JSON.stringify({ error: "Internal server error" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
