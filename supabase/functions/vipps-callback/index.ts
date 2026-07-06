import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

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

function isInsufficientStockError(error: unknown): boolean {
  const message =
    error && typeof error === "object" && "message" in error ? String((error as { message?: unknown }).message) : "";

  return message.toLowerCase().includes("insufficient stock");
}

function base64Encode(bytes: ArrayBuffer): string {
  const binary = String.fromCharCode(...new Uint8Array(bytes));
  return btoa(binary);
}

async function hmacSha256Base64(secret: string, content: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(content));
  return base64Encode(signature);
}

async function sha256Base64(content: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
  return base64Encode(digest);
}

async function verifyVippsWebhook(req: Request, rawBody: string): Promise<boolean> {
  const secret = getEnv("VIPPS_WEBHOOK_SECRET");
  if (!secret) {
    console.error("VIPPS_WEBHOOK_SECRET is not configured; rejecting webhook request");
    return false;
  }

  const contentHash = req.headers.get("x-ms-content-sha256") || "";
  const expectedContentHash = await sha256Base64(rawBody);
  if (contentHash !== expectedContentHash) return false;

  const url = new URL(req.url);
  const date = req.headers.get("x-ms-date") || "";
  const host = req.headers.get("host") || "";
  const pathAndQuery = `${url.pathname}${url.search}`;
  const signedString = `POST\n${pathAndQuery}\n${date};${host};${contentHash}`;
  const signature = await hmacSha256Base64(secret, signedString);
  const expectedAuthorization = `HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=${signature}`;

  return req.headers.get("authorization") === expectedAuthorization;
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

async function markOrderPaid(
  supabaseAdmin: ReturnType<typeof createClient>,
  orderId: string,
  vippsReference: string,
  details: unknown,
  vippsStatus: string,
) {
  const { data: order, error: orderError } = await supabaseAdmin
    .from("orders")
    .select("id, status, promo_code, customer_email")
    .eq("id", orderId)
    .single();

  if (orderError || !order) return { skipped: "order_not_found" };
  if (order.status === "paid" || order.status === "shipped") return { already_processed: true, status: order.status };

  const { data: updatedRows, error: updateError } = await supabaseAdmin
    .from("orders")
    .update({ status: "paid" })
    .eq("id", orderId)
    .eq("status", "pending")
    .select("id");

  if (updateError) {
    if (isInsufficientStockError(updateError)) {
      const cancelDetails = vippsStatus === "AUTHORIZED" ? await cancelVippsPayment(vippsReference) : null;
      const cancelledStatus = cancelDetails ? getVippsPaymentStatus(cancelDetails as Record<string, unknown>) : vippsStatus;

      await supabaseAdmin
        .from("orders")
        .update({
          status: "payment_review",
          vipps_status: cancelledStatus,
          vipps_callback_payload: cancelDetails ? { details, cancel: cancelDetails } : details,
        })
        .eq("id", orderId)
        .eq("status", "pending");

      return { status: "payment_review", reason: "insufficient_stock", vipps_cancelled: !!cancelDetails };
    }
    throw updateError;
  }

  if (!updatedRows || updatedRows.length === 0) return { already_processed: true };

  if (vippsStatus === "AUTHORIZED" && shouldAutoCaptureVipps()) {
    try {
      const amountValue = getVippsAmountValue(details as Record<string, unknown>);
      if (!amountValue) throw new Error("Vipps payment details did not include a capturable amount");

      const captureResponse = await captureVippsPayment(vippsReference, amountValue);
      const capturedDetails = await fetchVippsPaymentDetails(vippsReference);
      const capturedStatus = getVippsPaymentStatus(capturedDetails as Record<string, unknown>);
      const vippsTransactionId = ((captureResponse as Record<string, unknown>)?.pspReference ?? null) as string | null;

      await supabaseAdmin
        .from("orders")
        .update({
          vipps_status: capturedStatus,
          vipps_transaction_id: vippsTransactionId,
          vipps_callback_payload: { details, capture: { captureResponse, capturedDetails } },
        })
        .eq("id", orderId);
    } catch (captureError) {
      const captureMessage = captureError instanceof Error ? captureError.message : "Vipps capture failed";
      await supabaseAdmin
        .from("orders")
        .update({
          status: "payment_review",
          vipps_status: "CAPTURE_FAILED",
          vipps_callback_payload: { details, capture_error: captureMessage },
        })
        .eq("id", orderId);

      return { status: "payment_review", reason: "vipps_capture_failed" };
    }
  }

  if (order.promo_code) {
    const normalizedPromoCode = String(order.promo_code).trim().toUpperCase();
    const { error: incError } = await supabaseAdmin.rpc("increment_promo_used_count", { _code: normalizedPromoCode });
    if (incError) console.error("Failed to increment promo used_count:", incError);

    if (order.customer_email) {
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
          customer_email: String(order.customer_email).trim().toLowerCase(),
          order_id: orderId,
        });
        if (usageInsertError && usageInsertError.code !== "23505") {
          console.error("Failed to record promo usage:", usageInsertError);
        }
      }

      await supabaseAdmin
        .from("profiles")
        .update({ signup_discount_code: null })
        .eq("email", String(order.customer_email).trim().toLowerCase());
    }
  }

  await invokeInternalFunction("create-shipping-label", orderId);
  await invokeInternalFunction("send-order-confirmation", orderId);

  return { status: "paid" };
}

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      headers: { "Content-Type": "application/json" },
      status: 405,
    });
  }

  try {
    const url = new URL(req.url);
    const rawBody = await req.text();
    const isVerifiedWebhook = await verifyVippsWebhook(req, rawBody);
    if (!isVerifiedWebhook) {
      return new Response(JSON.stringify({ error: "Invalid webhook signature" }), {
        headers: { "Content-Type": "application/json" },
        status: 401,
      });
    }

    const payload = rawBody ? JSON.parse(rawBody) : {};
    const legacyMatch = url.pathname.match(/\/v2\/payments\/([^/]+)$/);
    const vippsReference = String(payload?.reference ?? legacyMatch?.[1] ?? "");
    if (!vippsReference) {
      return new Response(JSON.stringify({ error: "Missing Vipps payment reference" }), {
        headers: { "Content-Type": "application/json" },
        status: 400,
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    ) as ReturnType<typeof createClient>;

    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("id")
      .eq("vipps_order_id", vippsReference)
      .single();

    if (orderError || !order) {
      console.error("Vipps callback order not found:", vippsReference, orderError);
      return new Response(JSON.stringify({ received: true, skipped: "order_not_found" }), {
        headers: { "Content-Type": "application/json" },
        status: 200,
      });
    }

    const orderId = String(order.id);
    const details = await fetchVippsPaymentDetails(vippsReference);
    const vippsStatus = getVippsPaymentStatus(details as Record<string, unknown>);
    const vippsTransactionId = (details?.pspReference ?? payload?.pspReference ?? null) as string | null;

    await supabaseAdmin
      .from("orders")
      .update({
        vipps_status: vippsStatus,
        vipps_transaction_id: vippsTransactionId,
        vipps_callback_payload: { callback: payload, details },
      })
      .eq("id", orderId);

    if (["AUTHORIZED", "CAPTURED"].includes(vippsStatus)) {
      const result = await markOrderPaid(supabaseAdmin, orderId, vippsReference, { callback: payload, details }, vippsStatus);
      return new Response(JSON.stringify({ received: true, ...result }), {
        headers: { "Content-Type": "application/json" },
        status: 200,
      });
    }

    return new Response(JSON.stringify({ received: true, status: vippsStatus }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Vipps callback error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      headers: { "Content-Type": "application/json" },
      status: 500,
    });
  }
});
