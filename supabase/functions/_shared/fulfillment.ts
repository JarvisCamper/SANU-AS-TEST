import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

type SupabaseAdmin = ReturnType<typeof createClient>;

interface IntentRow {
  id: string;
  stripe_session_id: string | null;
  cart: {
    product_id: string;
    name: string;
    price: number;
    quantity: number;
    image_url?: string | null;
    color?: string | null;
  }[];
  customer: { name: string; email: string; phone?: string; address?: string; zip?: string; city?: string };
  shipping: Record<string, unknown> | null;
  billing: Record<string, unknown> | null;
  promo_code: string | null;
  discount_amount: number;
  is_gift: boolean;
  gift_message: string | null;
  gift_fee: number;
  delivery_method: string;
  pickup_location: Record<string, unknown> | null;
  total: number;
  user_id: string | null;
}

async function invokeInternalFunction(functionName: string, orderId: string): Promise<void> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error(`${functionName} skipped: missing Supabase env`);
    return;
  }

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({ order_id: orderId }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error(`${functionName} failed:`, response.status, body);
    }
  } catch (err) {
    console.error(`${functionName} error:`, err);
  }
}

/**
 * Fulfill a Stripe checkout intent: create the order (status='paid') and
 * order_items rows. Idempotent — safe to call from both the webhook and the
 * success-page verify-payment fallback. Relies on the UNIQUE index on
 * orders.stripe_session_id to dedupe concurrent calls.
 */
export async function fulfillIntent(
  supabaseAdmin: SupabaseAdmin,
  sessionId: string,
): Promise<{ order_id: string; created: boolean } | { error: string; status: number }> {
  const { data: existing } = await supabaseAdmin
    .from("orders")
    .select("id")
    .eq("stripe_session_id", sessionId)
    .maybeSingle();

  if (existing) {
    await supabaseAdmin.from("checkout_intents").delete().eq("stripe_session_id", sessionId);
    return { order_id: existing.id as string, created: false };
  }

  const { data: intent, error: intentError } = await supabaseAdmin
    .from("checkout_intents")
    .select("*")
    .eq("stripe_session_id", sessionId)
    .maybeSingle();

  if (intentError) return { error: intentError.message, status: 500 };
  if (!intent) return { error: "intent_not_found", status: 404 };

  const i = intent as unknown as IntentRow;
  const productIds = [...new Set(i.cart.map((item) => item.product_id).filter(Boolean))];
  const requestedByProductId = new Map<string, number>();
  for (const item of i.cart) {
    requestedByProductId.set(item.product_id, (requestedByProductId.get(item.product_id) ?? 0) + item.quantity);
  }

  const { data: products, error: productsError } = await supabaseAdmin
    .from("products")
    .select("id, name, stock, published, public_status")
    .in("id", productIds);

  if (productsError) return { error: productsError.message, status: 500 };

  const productMap = new Map((products ?? []).map((product) => [product.id as string, product]));
  for (const item of i.cart) {
    const product = productMap.get(item.product_id);
    if (!product || !product.published || product.public_status === "coming_soon") {
      return { error: `Product is not available: ${item.name}`, status: 400 };
    }

    const requestedQuantity = requestedByProductId.get(item.product_id) ?? item.quantity;
    if ((product.stock ?? 0) < requestedQuantity) {
      return { error: `Insufficient stock for product ${product.name ?? item.name}`, status: 400 };
    }
  }

  const orderInsert: Record<string, unknown> = {
    customer_name: i.customer.name,
    customer_email: i.customer.email,
    customer_phone: i.customer.phone || "",
    customer_address: i.customer.address || "",
    customer_zip: i.customer.zip || "",
    customer_city: i.customer.city || "",
    total: i.total,
    status: "processing",
    promo_code: i.promo_code,
    discount_amount: i.discount_amount,
    is_gift: i.is_gift,
    gift_message: i.gift_message,
    gift_fee: i.gift_fee,
    delivery_method: i.delivery_method,
    pickup_location: i.pickup_location,
    stripe_session_id: sessionId,
    user_id: i.user_id,
  };

  if (i.shipping) {
    const s = i.shipping as Record<string, unknown>;
    orderInsert.shipping_name = s.shipping_name ?? null;
    orderInsert.shipping_address = s.shipping_address ?? null;
    orderInsert.shipping_zip = s.shipping_zip ?? null;
    orderInsert.shipping_city = s.shipping_city ?? null;
  }

  if (i.billing) {
    const b = i.billing as Record<string, unknown>;
    orderInsert.billing_same_as_shipping = b.billing_same_as_shipping ?? true;
    orderInsert.billing_name = b.billing_name ?? null;
    orderInsert.billing_address = b.billing_address ?? null;
    orderInsert.billing_zip = b.billing_zip ?? null;
    orderInsert.billing_city = b.billing_city ?? null;
    orderInsert.billing_phone = b.billing_phone ?? null;
  }

  const { data: order, error: orderError } = await supabaseAdmin
    .from("orders")
    .insert(orderInsert)
    .select("id")
    .single();

  if (orderError) {
    if ((orderError as { code?: string }).code === "23505") {
      const { data: dup } = await supabaseAdmin
        .from("orders")
        .select("id")
        .eq("stripe_session_id", sessionId)
        .maybeSingle();
      if (dup) {
        await supabaseAdmin.from("checkout_intents").delete().eq("stripe_session_id", sessionId);
        return { order_id: dup.id as string, created: false };
      }
    }
    return { error: orderError.message, status: 500 };
  }

  const orderItems = i.cart.map((c) => ({
    order_id: order.id,
    product_id: c.product_id,
    product_name: c.name,
    product_color: c.color ?? null,
    product_image_url: c.image_url ?? null,
    quantity: c.quantity,
    price: c.price,
  }));

  const { error: itemsError } = await supabaseAdmin.from("order_items").insert(orderItems);
  if (itemsError) {
    await supabaseAdmin.from("orders").delete().eq("id", order.id);
    return { error: itemsError.message, status: 500 };
  }

  const { error: paidError } = await supabaseAdmin
    .from("orders")
    .update({ status: "paid" })
    .eq("id", order.id);

  if (paidError) {
    console.error("Failed to mark order paid:", paidError);
    return { error: paidError.message, status: 500 };
  }

  await supabaseAdmin.from("checkout_intents").delete().eq("stripe_session_id", sessionId);

  if (i.promo_code) {
    const normalizedPromoCode = String(i.promo_code).trim().toUpperCase();
    await supabaseAdmin.rpc("increment_promo_used_count", { _code: normalizedPromoCode });
    const normalizedEmail = String(i.customer.email).trim().toLowerCase();
    const { data: promoRow } = await supabaseAdmin
      .from("promo_codes")
      .select("id")
      .eq("code", normalizedPromoCode)
      .maybeSingle();
    if (promoRow) {
      await supabaseAdmin.from("promo_code_usages").insert({
        promo_code_id: promoRow.id,
        customer_email: normalizedEmail,
        order_id: order.id,
      });
    }

    await supabaseAdmin
      .from("profiles")
      .update({ signup_discount_code: null })
      .eq("email", normalizedEmail);
  }

  await invokeInternalFunction("create-shipping-label", order.id);
  await invokeInternalFunction("send-order-confirmation", order.id);

  return { order_id: order.id as string, created: true };
}
