import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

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
    /^https:\/\/[a-z0-9-]+\.lovableproject\.com$/i.test(origin) || /^https:\/\/[a-z0-9-]+\.lovable\.app$/i.test(origin)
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

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60_000;

const GIFT_FEE = 20; // NOK
const GIFT_MESSAGE_MAX_LENGTH = 120;
const SHIPPING_FEE = 69; // NOK
const FREE_SHIPPING_THRESHOLD = 3; // total qty >= 3 = free shipping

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

serve(async (req) => {
  console.log("create-checkout origin:", req.headers.get("origin"));

  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  if (isRateLimited(clientIp)) {
    return new Response(
      JSON.stringify({
        error: "For mange forespørsler. Vent litt og prøv igjen.",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 429,
      },
    );
  }

  try {
    const { items, customer, shipping, promo_code, is_gift, gift_message, delivery_method, pickup_location_id, billing } = await req.json();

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

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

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

    const { data: dbProducts, error: productsError } = await supabaseAdmin
      .from("products")
      .select("id, name, price, discount_percent, stock, image_url, color, published, public_status")
      .in("id", productIds);

    if (productsError) throw productsError;

    if (!dbProducts || dbProducts.length === 0) {
      throw new Error("No valid products found");
    }

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));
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
        insufficientStockItems.push(`${dbProduct.name} (ønsket: ${item.quantity}, på lager: ${dbProduct.stock})`);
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

      // Single source of truth: validate via RPC (same logic as validate-promo edge function).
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
    const giftMsg = isGift && typeof gift_message === "string" ? gift_message.slice(0, GIFT_MESSAGE_MAX_LENGTH) : null;

    const totalQty = validatedItems.reduce((sum, item) => sum + item.quantity, 0);
    const shippingFee =
      deliveryMethod === "delivery" && totalQty > 0 && totalQty < FREE_SHIPPING_THRESHOLD ? SHIPPING_FEE : 0;

    const finalTotal = Math.max(subtotal - discountAmount + giftFee + shippingFee, 0);

    // Build the snapshot stored on the checkout intent. NO order row is created
    // yet — the order is only inserted once Stripe confirms payment.
    const intentPayload: Record<string, unknown> = {
      cart: validatedItems.map((i) => ({
        product_id: i.product_id,
        name: i.name,
        price: i.price,
        quantity: i.quantity,
        image_url: i.image_url,
        color: i.color,
      })),
      customer: {
        name: customer.name,
        email: customer.email,
        phone: customer.phone || "",
        address: customer.address || "",
        zip: customer.zip || "",
        city: customer.city || "",
      },
      shipping: deliveryMethod === "delivery" && shippingData
        ? {
            shipping_name: shippingData.shipping_name || null,
            shipping_address: shippingData.shipping_address || null,
            shipping_zip: shippingData.shipping_zip || null,
            shipping_city: shippingData.shipping_city || null,
            shipping_phone: shippingData.shipping_phone || null,
          }
        : null,
      promo_code: appliedPromoCode,
      discount_amount: discountAmount,
      is_gift: isGift,
      gift_message: giftMsg,
      gift_fee: giftFee,
      delivery_method: deliveryMethod,
      pickup_location: pickupLocation,
      total: finalTotal,
    };

    if (billing && billing.billing_same_as_shipping === false) {
      intentPayload.billing = {
        billing_same_as_shipping: false,
        billing_name: billing.billing_name || null,
        billing_address: billing.billing_address || null,
        billing_zip: billing.billing_zip || null,
        billing_city: billing.billing_city || null,
        billing_phone: billing.billing_phone || null,
      };
    } else {
      intentPayload.billing = { billing_same_as_shipping: true };
    }

    const { data: intent, error: intentError } = await supabaseAdmin
      .from("checkout_intents")
      .insert({
        cart: intentPayload.cart,
        customer: intentPayload.customer,
        shipping: intentPayload.shipping,
        billing: intentPayload.billing,
        promo_code: appliedPromoCode,
        discount_amount: discountAmount,
        is_gift: isGift,
        gift_message: giftMsg,
        gift_fee: giftFee,
        delivery_method: deliveryMethod,
      pickup_location: pickupLocation,
        total: finalTotal,
      })
      .select("id")
      .single();

    if (intentError) throw intentError;

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = validatedItems.map((item) => {
      const productData: { name: string; images?: string[] } = {
        name: item.name,
      };

      if (item.image_url && item.image_url.startsWith("http")) {
        productData.images = [item.image_url];
      }

      return {
        price_data: {
          currency: "nok",
          product_data: productData,
          unit_amount: item.price * 100,
        },
        quantity: item.quantity,
      };
    });

    if (giftFee > 0) {
      lineItems.push({
        price_data: {
          currency: "nok",
          product_data: { name: "Gaveinnpakning" },
          unit_amount: giftFee * 100,
        },
        quantity: 1,
      });
    }

    if (shippingFee > 0) {
      lineItems.push({
        price_data: {
          currency: "nok",
          product_data: { name: "Frakt" },
          unit_amount: shippingFee * 100,
        },
        quantity: 1,
      });
    }

    let stripeDiscounts: Stripe.Checkout.SessionCreateParams.Discount[] | undefined;

    if (discountAmount > 0 && appliedPromoCode) {
      const coupon = await stripe.coupons.create({
        amount_off: discountAmount * 100,
        currency: "nok",
        duration: "once",
        name: `Rabattkode ${appliedPromoCode}`,
      });

      stripeDiscounts = [{ coupon: coupon.id }];
    }

    const requestOrigin = req.headers.get("origin") || "";
    const origin = isAllowedOrigin(requestOrigin) ? requestOrigin : "https://sanu.no";

    const session = await stripe.checkout.sessions.create({
      customer_email: customer.email,
      line_items: lineItems,
      mode: "payment",
      ...(stripeDiscounts ? { discounts: stripeDiscounts } : { allow_promotion_codes: false }),
      payment_intent_data: {
        receipt_email: customer.email,
      },
      success_url: `${origin}/order-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout`,
      metadata: {
        intent_id: intent.id,
        delivery_method: deliveryMethod,
      pickup_location: pickupLocation,
        billing_same_as_shipping: String(billing?.billing_same_as_shipping !== false),
        customer_email: customer.email,
      },
    });

    await supabaseAdmin
      .from("checkout_intents")
      .update({ stripe_session_id: session.id })
      .eq("id", intent.id);

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Checkout error:", error);

    return new Response(JSON.stringify({ error: "Internal server error" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
