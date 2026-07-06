import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const VIPPS_SYSTEM_NAME = "sanu";
const VIPPS_SYSTEM_VERSION = "1.0.0";
const VIPPS_SYSTEM_PLUGIN_NAME = "sanu-webshop";
const VIPPS_SYSTEM_PLUGIN_VERSION = "1.0.0";
const REQUIRED_VIPPS_ENV_KEYS = [
  "VIPPS_BASE_URL",
  "VIPPS_PRIMARY_SUBSCRIPTION_KEY",
  "VIPPS_MERCHANT_SERIAL_NUMBER",
  "VIPPS_CLIENT_ID",
  "VIPPS_CLIENT_SECRET",
];

const EXACT_ALLOWED_ORIGINS = new Set([
  "https://sanu.no",
  "https://www.sanu.no",
  "https://sanu-norway-friends.lovable.app",
  "http://localhost:8081",
  "http://127.0.0.1:8081",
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
  if (isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60_000;

const GIFT_FEE = 20;
const GIFT_MESSAGE_MAX_LENGTH = 120;
const SHIPPING_FEE = 69;
const FREE_SHIPPING_THRESHOLD = 3;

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

function normalizeBoolean(value: unknown): boolean {
  return value === true || value === "true" || value === 1 || value === "1";
}

function cleanEnvValue(value: string | undefined | null): string {
  return (value ?? "").trim().replace(/^['"]|['"]$/g, "");
}

function getEnv(key: string): string {
  return cleanEnvValue(Deno.env.get(key));
}

function requireEnv(key: string): string {
  const value = getEnv(key);
  if (!value) throw new Error(`Missing required env var: ${key}`);
  return value;
}

function getVippsBaseUrl(): string {
  return requireEnv("VIPPS_BASE_URL").replace(/\/$/, "");
}

function getVippsTokenUrl(): string {
  return getEnv("VIPPS_TOKEN_URL") || `${getVippsBaseUrl()}/accesstoken/get`;
}

// Returns a user-friendly error response so payment errors don't leak internals
function getSafeErrorResponse(err: unknown, corsHeaders: Record<string, string>) {
  const message = err instanceof Error ? err.message : "Internal server error";
  const debug = message.includes("token request")
    ? "Vipps token auth failed"
    : message.includes("403")
    ? "Vipps payment rejected (403)"
    : message.includes("404")
    ? "Vipps endpoint not found (wrong URL)"
    : message.includes("Invalid URL")
    ? "VIPPS_BASE_URL is not configured"
    : message;

  console.error("Safe Vipps checkout error:", debug);

  return new Response(
    JSON.stringify({
      error: "Vipps payment is not available right now. Please try card again later.",
    }),
    {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 503,
    },
  );
}

async function getVippsAccessToken(): Promise<string> {
  const tokenUrl = getVippsTokenUrl();
  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": requireEnv("VIPPS_PRIMARY_SUBSCRIPTION_KEY"),
      client_id: requireEnv("VIPPS_CLIENT_ID"),
      client_secret: requireEnv("VIPPS_CLIENT_SECRET"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials", scope: "email" }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Vipps token request failed (${response.status}): ${body}`);
  }

  const data = await response.json();
  if (!data?.access_token) throw new Error("Vipps token response did not include access_token");
  return data.access_token;
}

function getVippsApiHeaders(accessToken: string, idempotencyKey?: string) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "Ocp-Apim-Subscription-Key": requireEnv("VIPPS_PRIMARY_SUBSCRIPTION_KEY"),
    "Merchant-Serial-Number": requireEnv("VIPPS_MERCHANT_SERIAL_NUMBER"),
    "Vipps-System-Name": VIPPS_SYSTEM_NAME,
    "Vipps-System-Version": VIPPS_SYSTEM_VERSION,
    "Vipps-System-Plugin-Name": VIPPS_SYSTEM_PLUGIN_NAME,
    "Vipps-System-Plugin-Version": VIPPS_SYSTEM_PLUGIN_VERSION,
    "Content-Type": "application/json",
  };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  return headers;
}

// Vipps ePayment expects digits only, no '+', matching ^\d{9,15}$
// e.g. "4740921833" for a Norwegian number.
function formatVippsPhone(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("47") && digits.length === 10) return digits;
  if (digits.length === 8) return `47${digits}`;
  if (/^\d{9,15}$/.test(digits)) return digits;
  return null;
}

serve(async (req: Request) => {
  console.log("create-vipps-checkout origin:", req.headers.get("origin"));

  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  if (isRateLimited(clientIp)) {
    return new Response(
      JSON.stringify({ error: "For mange forespørsler. Vent litt og prøv igjen." }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 429 },
    );
  }

  try {
    const { items, customer, shipping, promo_code, is_gift, gift_message, delivery_method, pickup_location_id, billing } =
      await req.json();

    for (const key of REQUIRED_VIPPS_ENV_KEYS) requireEnv(key);

    if (!items?.length || !customer?.email) {
      throw new Error("Missing items or customer info");
    }

    const deliveryMethod = delivery_method === "pickup" ? "pickup" : "delivery";
    const isGift = normalizeBoolean(is_gift);
    let pickupLocation: Record<string, unknown> | null = null;
    if (deliveryMethod === "pickup") {
      if (typeof pickup_location_id !== "string") throw new Error("Please choose a pickup location");
      const { data, error } = await supabaseAdmin.from("pickup_locations").select("id,name,address,postal_code,city,country,opening_hours").eq("id", pickup_location_id).eq("is_active", true).maybeSingle();
      if (error || !data) throw new Error("The selected pickup location is no longer available");
      pickupLocation = data as Record<string, unknown>;
    }


    const shippingData =
      deliveryMethod === "delivery"
        ? {
            shipping_name: shipping?.shipping_name ?? customer?.name ?? "",
            shipping_address: shipping?.shipping_address ?? customer?.address ?? "",
            shipping_zip: shipping?.shipping_zip ?? customer?.zip ?? "",
            shipping_city: shipping?.shipping_city ?? customer?.city ?? "",
            shipping_phone: shipping?.shipping_phone ?? customer?.phone ?? "",
            shipping_country: shipping?.shipping_country ?? customer?.country ?? "NO",
          }
        : null;

    const NORWAY_ZIP = /^\d{4}$/;

    const bad = (msg: string) =>
      new Response(JSON.stringify({ error: msg }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });

    if (deliveryMethod === "delivery" && shippingData) {
      const country = String(shippingData.shipping_country).toUpperCase();
      if (country !== "NO") {
        return bad("Vi leverer kun til Norge");
      }
      if (!String(shippingData.shipping_name).trim()) {
        return bad("Leveringsnavn mangler");
      }
      if (!String(shippingData.shipping_address).trim()) {
        return bad("Leveringsadresse mangler");
      }
      if (!String(shippingData.shipping_city).trim()) {
        return bad("Leveringsby mangler");
      }
      if (!NORWAY_ZIP.test(String(shippingData.shipping_zip).trim())) {
        return bad("Ugyldig norsk postnummer");
      }
    }

    if (billing && billing.billing_same_as_shipping === false) {
      const billCountry = String(billing.billing_country ?? "NO").toUpperCase();
      if (billCountry !== "NO") {
        return bad("Faktura-adresse må være i Norge");
      }
      if (!NORWAY_ZIP.test(String(billing.billing_zip ?? "").trim())) {
        return bad("Ugyldig norsk postnummer for faktura-adresse");
      }
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const requestedItems: { product_id: string; quantity: number }[] = items.map(
      (i: { product_id: string; quantity: number }) => ({
        product_id: i.product_id,
        quantity: Number(i.quantity),
      }),
    );

    if (
      requestedItems.some(
        (item) =>
          !item.product_id ||
          !Number.isSafeInteger(item.quantity) ||
          item.quantity < 1 ||
          item.quantity > 99,
      )
    ) {
      return bad("Ugyldig antall");
    }

    const productIds = requestedItems.map((i) => i.product_id);

    type DbProduct = {
      id: string;
      name: string;
      price: number;
      discount_percent: number | null;
      stock: number;
      image_url: string;
      color: string | null;
      published: boolean;
    };

    const { data: dbProducts, error: productsError } = await supabaseAdmin
      .from("products")
      .select("id, name, price, discount_percent, stock, image_url, color, published, public_status")
      .in("id", productIds);

    if (productsError) throw productsError;
    if (!dbProducts || dbProducts.length === 0) {
      throw new Error("No valid products found");
    }

    const productMap = new Map((dbProducts as DbProduct[]).map((p) => [p.id, p]));
    const roundSalePriceToEndingNine = (salePrice: number, originalPrice: number) => {
      if (!Number.isFinite(salePrice) || salePrice <= 0) return 0;
      const roundedUp = Math.ceil((salePrice + 1) / 10) * 10 - 1;
      if (roundedUp >= originalPrice) {
        return Math.max(0, Math.ceil(originalPrice / 10) * 10 - 11);
      }
      return Math.max(0, roundedUp);
    };

    const getSalePrice = (price: number, discountPercent?: number | null) => {
      const percent = Math.min(100, Math.max(0, Math.round(Number(discountPercent ?? 0))));
      return percent > 0 ? roundSalePriceToEndingNine(price * (1 - percent / 100), price) : price;
    };

    const validatedItems: {
      product_id: string;
      name: string;
      price: number;
      quantity: number;
      image_url: string;
      color: string | null;
    }[] = [];

    const outOfStockItems: string[] = [];
    const insufficientStockItems: string[] = [];

    for (const item of requestedItems) {
      const dbProduct = productMap.get(item.product_id);
      if (!dbProduct) {
        throw new Error(`Product not found: ${item.product_id}`);
      }
      if (!dbProduct.published || dbProduct.public_status === "coming_soon") {
        throw new Error(`Product is not available: ${dbProduct.name}`);
      }
      if (dbProduct.stock === 0) {
        outOfStockItems.push(dbProduct.name);
        continue;
      }
      if (dbProduct.stock < item.quantity) {
        insufficientStockItems.push(
          `${dbProduct.name} (ønsket: ${item.quantity}, på lager: ${dbProduct.stock})`,
        );
        continue;
      }
      validatedItems.push({
        product_id: dbProduct.id,
        name: dbProduct.name,
        price: getSalePrice(dbProduct.price, dbProduct.discount_percent),
        quantity: item.quantity,
        image_url: dbProduct.image_url,
        color: dbProduct.color ?? null,
      });
    }

    if (outOfStockItems.length > 0) {
      throw new Error(`Utsolgt: ${outOfStockItems.join(", ")}`);
    }
    if (insufficientStockItems.length > 0) {
      throw new Error(`Ikke nok på lager: ${insufficientStockItems.join(", ")}`);
    }
    if (validatedItems.length === 0) {
      throw new Error("No valid items in order");
    }

    const subtotal = validatedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

    let appliedPromoCode: string | null = null;
    let discountAmount = 0;

    if (promo_code && typeof promo_code === "string" && promo_code.trim()) {
      const normalizedEmail = String(customer.email).trim().toLowerCase();

      const { data: validation, error: validationError } = await supabaseAdmin.rpc("validate_promo_code", {
        _code: promo_code,
        _subtotal: subtotal,
        _email: normalizedEmail,
      });

      if (validationError) {
        console.error("validate_promo_code RPC error:", validationError);
        return new Response(JSON.stringify({ error: "Kunne ikke validere rabattkode. Prøv igjen." }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const v = (validation ?? {}) as Record<string, unknown>;
      if (!v.valid) {
        const reason = String(v.reason ?? "invalid");
        const messages: Record<string, string> = {
          invalid: "Ugyldig rabattkode",
          inactive: "Rabattkoden er ikke aktiv",
          expired: "Rabattkoden er utløpt",
          limit_reached: "Rabattkoden er brukt opp",
          min_order: `Minimumsbeløp ${v.min_order_amount ?? ""} kr ikke oppfylt`,
          already_used: "Du har allerede brukt denne rabattkoden",
          not_owner: "Rabattkoden er knyttet til en annen e-post",
        };
        return new Response(JSON.stringify({ error: messages[reason] ?? messages.invalid }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      appliedPromoCode = String(v.code);
      discountAmount = Math.max(0, Number(v.discount_amount ?? 0));
    }

    const giftFee = isGift ? GIFT_FEE : 0;
    const giftMsg =
      isGift && typeof gift_message === "string" ? gift_message.slice(0, GIFT_MESSAGE_MAX_LENGTH) : null;

    const totalQty = validatedItems.reduce((sum, item) => sum + item.quantity, 0);
    const shippingFee =
      deliveryMethod === "delivery" && totalQty > 0 && totalQty < FREE_SHIPPING_THRESHOLD ? SHIPPING_FEE : 0;

    const finalTotal = Math.max(subtotal - discountAmount + giftFee + shippingFee, 0);

    const orderInsert: Record<string, unknown> = {
      customer_name: customer.name,
      customer_email: customer.email,
      customer_phone: customer.phone || "",
      customer_address: customer.address || "",
      customer_zip: customer.zip || "",
      customer_city: customer.city || "",
      total: finalTotal,
      status: "pending",
      payment_provider: "vipps",
      promo_code: appliedPromoCode,
      discount_amount: discountAmount,
      is_gift: isGift,
      gift_message: giftMsg,
      gift_fee: giftFee,
      delivery_method: deliveryMethod,
      pickup_location: pickupLocation,
    };

    if (deliveryMethod === "delivery" && shippingData) {
      orderInsert.shipping_name = shippingData.shipping_name || null;
      orderInsert.shipping_address = shippingData.shipping_address || null;
      orderInsert.shipping_zip = shippingData.shipping_zip || null;
      orderInsert.shipping_city = shippingData.shipping_city || null;
    }

    if (billing && billing.billing_same_as_shipping === false) {
      orderInsert.billing_same_as_shipping = false;
      orderInsert.billing_name = billing.billing_name || null;
      orderInsert.billing_address = billing.billing_address || null;
      orderInsert.billing_zip = billing.billing_zip || null;
      orderInsert.billing_city = billing.billing_city || null;
      orderInsert.billing_phone = billing.billing_phone || null;
    } else {
      orderInsert.billing_same_as_shipping = true;
      if (deliveryMethod === "delivery" && shippingData) {
        orderInsert.billing_name = shippingData.shipping_name || customer.name || null;
        orderInsert.billing_address = shippingData.shipping_address || null;
        orderInsert.billing_zip = shippingData.shipping_zip || null;
        orderInsert.billing_city = shippingData.shipping_city || null;
        orderInsert.billing_phone = shippingData.shipping_phone || customer.phone || null;
      } else {
        orderInsert.billing_name = customer.name || null;
        orderInsert.billing_address = customer.address || null;
        orderInsert.billing_zip = customer.zip || null;
        orderInsert.billing_city = customer.city || null;
        orderInsert.billing_phone = customer.phone || null;
      }
    }

    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .insert(orderInsert)
      .select("id")
      .single();

    if (orderError) throw orderError;

    const orderItems = validatedItems.map((item) => ({
      order_id: order.id,
      product_id: item.product_id,
      product_name: item.name,
      product_color: item.color,
      product_image_url: item.image_url,
      quantity: item.quantity,
      price: item.price,
    }));

    const { error: itemsError } = await supabaseAdmin.from("order_items").insert(orderItems);
    if (itemsError) throw itemsError;

    // Build return URL from request origin so localhost and prod both work
    const requestOrigin = req.headers.get("origin") || "";
    const origin = isAllowedOrigin(requestOrigin) ? requestOrigin : "https://sanu.no";
    const returnUrl = `${origin}/order-success?order_id=${order.id}`;

    // Vipps reference: prefixed so it's identifiable in Vipps portal logs
    const vippsReference = `sanu-${order.id}`;

    const accessToken = await getVippsAccessToken();
    const baseUrl = getVippsBaseUrl();

    const paymentBody: Record<string, unknown> = {
      amount: {
        currency: "NOK",
        value: Math.round(finalTotal * 100), // øre — Math.round guards against float drift
      },
      paymentMethod: { type: "WALLET" },
      reference: vippsReference,
      returnUrl,
      userFlow: "WEB_REDIRECT",
      paymentDescription: `Sanu bestilling`,
    };

    const formattedPhone = customer.phone ? formatVippsPhone(String(customer.phone)) : null;
    if (formattedPhone) {
      paymentBody.customer = { phoneNumber: formattedPhone };
    }

    const vippsResponse = await fetch(`${baseUrl}/epayment/v1/payments`, {
      method: "POST",
      headers: getVippsApiHeaders(accessToken, `create-${vippsReference}`),
      body: JSON.stringify(paymentBody),
    });

    const vippsData = await vippsResponse.json().catch(() => null);

    if (!vippsResponse.ok) {
      console.error("Vipps payment creation failed:", vippsResponse.status, JSON.stringify(vippsData));
      throw new Error(
        `Vipps payment initiation failed (${vippsResponse.status}): ${JSON.stringify(vippsData)}`,
      );
    }

    const redirectUrl = (vippsData as Record<string, unknown>)?.redirectUrl;
    if (!redirectUrl || typeof redirectUrl !== "string") {
      throw new Error("Vipps payment response did not include redirectUrl");
    }

    await supabaseAdmin
      .from("orders")
      .update({ vipps_order_id: vippsReference })
      .eq("id", order.id);

    return new Response(JSON.stringify({ url: redirectUrl }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Vipps checkout error:", error);
    return getSafeErrorResponse(error, corsHeaders);
  }
});
