import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const ALLOWED_ORIGINS = [
  "https://sanu-norway-friends.lovable.app",
  "https://sanu.no",
  "https://www.sanu.no",
  "http://localhost:8081",
  "http://127.0.0.1:8081",
];
const VIPPS_SYSTEM_NAME = "sanu";
const VIPPS_SYSTEM_VERSION = "1.0.0";
const VIPPS_SYSTEM_PLUGIN_NAME = "sanu-webshop";
const VIPPS_SYSTEM_PLUGIN_VERSION = "1.0.0";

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

function isInsufficientStockError(error: unknown): boolean {
  const message =
    error && typeof error === "object" && "message" in error ? String((error as { message?: unknown }).message) : "";

  return message.toLowerCase().includes("insufficient stock");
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
  };

  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  return headers;
}

async function fetchVippsPaymentDetails(vippsReference: string) {
  const accessToken = await getVippsAccessToken();
  const baseUrl = getVippsBaseUrl();

  const response = await fetch(`${baseUrl}/epayment/v1/payments/${encodeURIComponent(vippsReference)}`, {
    method: "GET",
    headers: getVippsApiHeaders(accessToken),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(`Vipps details request failed (${response.status}): ${JSON.stringify(data)}`);
  }

  return data;
}

function getVippsPaymentStatus(details: Record<string, unknown>): string {
  const amount = details.amount as Record<string, unknown> | undefined;
  const aggregate = details.aggregate as Record<string, unknown> | undefined;
  const refundedAmount = aggregate?.refundedAmount as Record<string, unknown> | undefined;
  const capturedAmount = aggregate?.capturedAmount as Record<string, unknown> | undefined;
  const totalValue = Number(amount?.value);
  const refundedValue = Number(refundedAmount?.value);
  if (Number.isFinite(totalValue) && totalValue > 0 && Number.isFinite(refundedValue) && refundedValue >= totalValue) {
    return "REFUNDED";
  }

  const capturedValue = Number(capturedAmount?.value);
  if (Number.isFinite(totalValue) && totalValue > 0 && Number.isFinite(capturedValue) && capturedValue >= totalValue) {
    return "CAPTURED";
  }

  const cancelledAmount = aggregate?.cancelledAmount as Record<string, unknown> | undefined;
  const cancelledValue = Number(cancelledAmount?.value);
  if (
    Number.isFinite(totalValue) &&
    totalValue > 0 &&
    Number.isFinite(cancelledValue) &&
    cancelledValue >= totalValue &&
    (!Number.isFinite(capturedValue) || capturedValue === 0)
  ) {
    return "CANCELLED";
  }

  if (details.state) return String(details.state).toUpperCase();

  const transactionInfo = details.transactionInfo as Record<string, unknown> | undefined;
  if (transactionInfo?.status) return String(transactionInfo.status).toUpperCase();

  const history = Array.isArray(details.transactionLogHistory) ? details.transactionLogHistory : [];
  const successfulOperations = history
    .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === "object" && entry.operationSuccess === true)
    .map((entry) => String(entry.operation ?? "").toUpperCase())
    .filter(Boolean);

  return successfulOperations.at(-1) ?? "UNKNOWN";
}

function getVippsAmountValue(details: Record<string, unknown>): number | null {
  const amount = details.amount as Record<string, unknown> | undefined;
  const value = Number(amount?.value);
  return Number.isFinite(value) && value > 0 ? value : null;
}

async function captureVippsPayment(vippsReference: string, amountValue: number) {
  const accessToken = await getVippsAccessToken();
  const baseUrl = getVippsBaseUrl();

  const response = await fetch(`${baseUrl}/epayment/v1/payments/${encodeURIComponent(vippsReference)}/capture`, {
    method: "POST",
    headers: {
      ...getVippsApiHeaders(accessToken, `capture-${vippsReference}`),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      modificationAmount: {
        currency: "NOK",
        value: amountValue,
      },
    }),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(`Vipps capture request failed (${response.status}): ${JSON.stringify(data)}`);
  }

  return data;
}

async function cancelVippsPayment(vippsReference: string) {
  const accessToken = await getVippsAccessToken();
  const baseUrl = getVippsBaseUrl();

  const response = await fetch(`${baseUrl}/epayment/v1/payments/${encodeURIComponent(vippsReference)}/cancel`, {
    method: "POST",
    headers: {
      ...getVippsApiHeaders(accessToken, `cancel-${vippsReference}`),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({}),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(`Vipps cancel request failed (${response.status}): ${JSON.stringify(data)}`);
  }

  return data;
}

function shouldAutoCaptureVipps(): boolean {
  return Deno.env.get("VIPPS_AUTO_CAPTURE") === "true";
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

async function recordPaidOrderSideEffects(supabaseAdmin: ReturnType<typeof createClient>, order: { id: string; promo_code?: string | null; customer_email?: string | null }) {
  if (order.promo_code) {
    const normalizedPromoCode = String(order.promo_code).trim().toUpperCase();
    const { error: incError } = await supabaseAdmin.rpc("increment_promo_used_count", { _code: normalizedPromoCode });

    if (incError) {
      console.error("Failed to atomically increment promo used_count:", incError);
    }

    if (order.customer_email) {
      const normalizedEmail = String(order.customer_email).trim().toLowerCase();
      const { data: promoRow, error: promoFetchError } = await supabaseAdmin
        .from("promo_codes")
        .select("id")
        .eq("code", normalizedPromoCode)
        .maybeSingle();

      if (promoFetchError) {
        console.error("Failed to fetch promo id for usage row:", promoFetchError);
      } else if (promoRow) {
        const { error: usageInsertError } = await supabaseAdmin.from("promo_code_usages").insert({
          promo_code_id: promoRow.id,
          customer_email: normalizedEmail,
          order_id: order.id,
        });

        if (usageInsertError && usageInsertError.code !== "23505") {
          console.error("Failed to record promo usage:", usageInsertError);
        }
      }

      await supabaseAdmin
        .from("profiles")
        .update({ signup_discount_code: null })
        .eq("email", normalizedEmail);
    }
  }

  await invokeInternalFunction("create-shipping-label", order.id);
  await invokeInternalFunction("send-order-confirmation", order.id);
}

serve(async (req) => {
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

  try {
    const body = await req.json().catch(() => ({}));
    const { order_id, session_id } = body as { order_id?: string; session_id?: string };

    // New flow: fulfillment via Stripe session_id (no pre-created order).
    if (session_id && !order_id) {
      const supabaseAdmin = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      );
      const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
        apiVersion: "2025-08-27.basil",
      });
      const session = await stripe.checkout.sessions.retrieve(session_id);
      if (session.payment_status !== "paid") {
        return new Response(JSON.stringify({ status: session.payment_status }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }
      const { fulfillIntent } = await import("../_shared/fulfillment.ts");
      const result = await fulfillIntent(supabaseAdmin, session_id);
      if ("error" in result) {
        return new Response(JSON.stringify({ status: "pending", reason: result.error }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }
      const { data: fulfilledOrder } = await supabaseAdmin.from("orders").select("sale_number").eq("id", result.order_id).single();
      return new Response(JSON.stringify({ status: "paid", order_id: result.order_id, sale_number: fulfilledOrder?.sale_number ?? null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    if (!order_id) {
      return new Response(JSON.stringify({ error: "Missing order_id or session_id" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("id, sale_number, status, stripe_session_id, vipps_order_id, promo_code, customer_email")
      .eq("id", order_id)
      .single();

    if (orderError || !order) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 404,
      });
    }

    if (order.status === "paid" || order.status === "shipped") {
      await invokeInternalFunction("send-order-confirmation", String(order.id));
      return new Response(JSON.stringify({ status: order.status, order_id: order.id, sale_number: order.sale_number }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    if (order.vipps_order_id) {
      const orderForSideEffects = {
        id: String(order.id),
        promo_code: order.promo_code ? String(order.promo_code) : null,
        customer_email: order.customer_email ? String(order.customer_email) : null,
      };
      const details = await fetchVippsPaymentDetails(String(order.vipps_order_id));
      let vippsStatus = getVippsPaymentStatus(details as Record<string, unknown>);
      let vippsTransactionId = (details?.pspReference ?? null) as string | null;

      await supabaseAdmin
        .from("orders")
        .update({
          vipps_status: vippsStatus,
          vipps_transaction_id: vippsTransactionId,
          vipps_callback_payload: details,
        })
        .eq("id", order_id);

      if (!["AUTHORIZED", "CAPTURED"].includes(vippsStatus)) {
        return new Response(JSON.stringify({ status: vippsStatus.toLowerCase() }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      const { data: updatedRows, error: updateError } = await supabaseAdmin
        .from("orders")
        .update({ status: "paid" })
        .eq("id", order_id)
        .eq("status", "pending")
        .select("id");

      if (updateError) {
        if (isInsufficientStockError(updateError)) {
          const cancelDetails = vippsStatus === "AUTHORIZED" ? await cancelVippsPayment(String(order.vipps_order_id)) : null;
          const cancelledStatus = cancelDetails ? getVippsPaymentStatus(cancelDetails as Record<string, unknown>) : vippsStatus;

          await supabaseAdmin
            .from("orders")
            .update({
              status: "payment_review",
              vipps_status: cancelledStatus,
              vipps_callback_payload: cancelDetails ? { details, cancel: cancelDetails } : details,
            })
            .eq("id", order_id)
            .eq("status", "pending");

          return new Response(JSON.stringify({ status: "payment_review", reason: "insufficient_stock", vipps_cancelled: !!cancelDetails }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
          });
        }

        throw updateError;
      }

      if (updatedRows && updatedRows.length > 0) {
        if (vippsStatus === "AUTHORIZED" && shouldAutoCaptureVipps()) {
          try {
            const amountValue = getVippsAmountValue(details as Record<string, unknown>);
            if (!amountValue) throw new Error("Vipps payment details did not include a capturable amount");

            const captureResponse = await captureVippsPayment(String(order.vipps_order_id), amountValue);
            const capturedDetails = await fetchVippsPaymentDetails(String(order.vipps_order_id));
            vippsStatus = getVippsPaymentStatus(capturedDetails as Record<string, unknown>);
            vippsTransactionId = ((captureResponse as Record<string, unknown>)?.pspReference ?? vippsTransactionId) as string | null;

            await supabaseAdmin
              .from("orders")
              .update({
                vipps_status: vippsStatus,
                vipps_transaction_id: vippsTransactionId,
                vipps_callback_payload: { details, capture: { captureResponse, capturedDetails } },
              })
              .eq("id", order_id);
          } catch (captureError) {
            const captureMessage = captureError instanceof Error ? captureError.message : "Vipps capture failed";
            await supabaseAdmin
              .from("orders")
              .update({
                status: "payment_review",
                vipps_status: "CAPTURE_FAILED",
                vipps_callback_payload: { details, capture_error: captureMessage },
              })
              .eq("id", order_id);

            return new Response(JSON.stringify({ status: "payment_review", reason: "vipps_capture_failed" }), {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
              status: 200,
            });
          }
        }

        await recordPaidOrderSideEffects(supabaseAdmin, orderForSideEffects);
      }

      return new Response(JSON.stringify({ status: "paid", order_id: order.id, sale_number: order.sale_number }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    if (!order.stripe_session_id) {
      return new Response(JSON.stringify({ error: "No Stripe session associated with this order" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const session = await stripe.checkout.sessions.retrieve(order.stripe_session_id);

    if (session.payment_status !== "paid") {
      return new Response(JSON.stringify({ status: session.payment_status }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Atomic update: only one process can move pending -> paid
    const { data: updatedRows, error: updateError } = await supabaseAdmin
      .from("orders")
      .update({ status: "paid" })
      .eq("id", order_id)
      .eq("status", "pending")
      .select("id");

    if (updateError) {
      if (isInsufficientStockError(updateError)) {
        await supabaseAdmin
          .from("orders")
          .update({ status: "payment_review" })
          .eq("id", order_id)
          .eq("status", "pending");

        return new Response(JSON.stringify({ status: "payment_review", reason: "insufficient_stock" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      throw updateError;
    }

    const wasUpdated = !!updatedRows && updatedRows.length > 0;

    // If no row was updated, another process already handled it
    if (!wasUpdated) {
      const { data: latestOrder, error: latestOrderError } = await supabaseAdmin
        .from("orders")
        .select("status")
        .eq("id", order_id)
        .single();

      if (latestOrderError || !latestOrder) {
        throw latestOrderError || new Error("Failed to fetch latest order status");
      }

      return new Response(JSON.stringify({ status: latestOrder.status, order_id, sale_number: latestOrder.sale_number, already_processed: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    console.log(`Fallback: order ${order_id} marked as paid`);

    // Trigger side effects only after successful atomic update.
    await invokeInternalFunction("create-shipping-label", order_id);
    await invokeInternalFunction("send-order-confirmation", order_id);

    return new Response(JSON.stringify({ status: "paid", order_id: order.id, sale_number: order.sale_number }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Verify payment error:", error);

    return new Response(JSON.stringify({ error: "Internal server error" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
