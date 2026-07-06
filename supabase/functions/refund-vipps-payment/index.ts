import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const EXACT_ALLOWED_ORIGINS = new Set([
  "https://sanu.no",
  "https://www.sanu.no",
  "https://sanu-norway-friends.lovable.app",
]);

const VIPPS_SYSTEM_NAME = "sanu";
const VIPPS_SYSTEM_VERSION = "1.0.0";
const VIPPS_SYSTEM_PLUGIN_NAME = "sanu-webshop";
const VIPPS_SYSTEM_PLUGIN_VERSION = "1.0.0";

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

function getAmountValue(details: Record<string, unknown>, key: string): number {
  const aggregate = details.aggregate as Record<string, unknown> | undefined;
  const amount = aggregate?.[key] as Record<string, unknown> | undefined;
  const value = Number(amount?.value);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function getTotalAmountValue(details: Record<string, unknown>): number {
  const amount = details.amount as Record<string, unknown> | undefined;
  const value = Number(amount?.value);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function getVippsPaymentStatus(details: Record<string, unknown>): string {
  const totalValue = getTotalAmountValue(details);
  const refundedValue = getAmountValue(details, "refundedAmount");
  if (totalValue > 0 && refundedValue >= totalValue) return "REFUNDED";

  const capturedValue = getAmountValue(details, "capturedAmount");
  if (totalValue > 0 && capturedValue >= totalValue) return "CAPTURED";

  const cancelledValue = getAmountValue(details, "cancelledAmount");
  if (totalValue > 0 && cancelledValue >= totalValue && capturedValue === 0) return "CANCELLED";

  if (details.state) return String(details.state).toUpperCase();
  const transactionInfo = details.transactionInfo as Record<string, unknown> | undefined;
  if (transactionInfo?.status) return String(transactionInfo.status).toUpperCase();
  return "UNKNOWN";
}

async function assertAdmin(req: Request, admin: ReturnType<typeof createClient>) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) throw new Error("Unauthorized");

  const userClient = createClient(
    requireEnv("SUPABASE_URL"),
    requireEnv("SUPABASE_ANON_KEY"),
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: userData } = await userClient.auth.getUser();
  const user = userData?.user;
  if (!user) throw new Error("Unauthorized");

  const { data: roleRows } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin");
  if (!roleRows || roleRows.length === 0) throw new Error("Forbidden");
}

async function getVippsAccessToken(): Promise<string> {
  const response = await fetch(getVippsTokenUrl(), {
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

async function fetchVippsPaymentDetails(vippsReference: string) {
  const accessToken = await getVippsAccessToken();
  const response = await fetch(`${getVippsBaseUrl()}/epayment/v1/payments/${encodeURIComponent(vippsReference)}`, {
    method: "GET",
    headers: getVippsApiHeaders(accessToken),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`Vipps details request failed (${response.status}): ${JSON.stringify(data)}`);
  return data as Record<string, unknown>;
}

async function refundVippsPayment(vippsReference: string, amountValue: number, idempotencyKey: string) {
  const accessToken = await getVippsAccessToken();
  const response = await fetch(`${getVippsBaseUrl()}/epayment/v1/payments/${encodeURIComponent(vippsReference)}/refund`, {
    method: "POST",
    headers: getVippsApiHeaders(accessToken, idempotencyKey),
    body: JSON.stringify({
      modificationAmount: {
        currency: "NOK",
        value: amountValue,
      },
    }),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`Vipps refund request failed (${response.status}): ${JSON.stringify(data)}`);
  return data;
}

async function cancelVippsPayment(vippsReference: string, idempotencyKey: string) {
  const accessToken = await getVippsAccessToken();
  const response = await fetch(`${getVippsBaseUrl()}/epayment/v1/payments/${encodeURIComponent(vippsReference)}/cancel`, {
    method: "POST",
    headers: getVippsApiHeaders(accessToken, idempotencyKey),
    body: JSON.stringify({}),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`Vipps cancel request failed (${response.status}): ${JSON.stringify(data)}`);
  return data;
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 405,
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

    const admin = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"));
    await assertAdmin(req, admin);

    const { data: order, error: orderError } = await admin
      .from("orders")
      .select("id, status, total, payment_provider, vipps_order_id")
      .eq("id", order_id)
      .single();

    if (orderError || !order) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 404,
      });
    }

    if (order.status === "refunded") {
      return new Response(JSON.stringify({ status: "refunded", already_processed: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    if (!["paid", "shipped", "payment_review"].includes(String(order.status))) {
      return new Response(JSON.stringify({ error: "Order is not refundable from its current status" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    if (!order.vipps_order_id) {
      return new Response(JSON.stringify({ error: "Order is not a Vipps payment" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const vippsReference = String(order.vipps_order_id);
    const details = await fetchVippsPaymentDetails(vippsReference);
    const statusBefore = getVippsPaymentStatus(details);
    const capturedValue = getAmountValue(details, "capturedAmount");
    const refundedValue = getAmountValue(details, "refundedAmount");
    const refundableValue = Math.max(capturedValue - refundedValue, 0);

    let operation: "refund" | "cancel" | "already_refunded";
    let operationResponse: unknown = null;

    if (statusBefore === "REFUNDED" || refundableValue === 0) {
      if (["AUTHORIZED", "CREATED"].includes(statusBefore)) {
        operation = "cancel";
        operationResponse = await cancelVippsPayment(vippsReference, `cancel-refund-${order.id}`);
      } else {
        operation = "already_refunded";
      }
    } else {
      operation = "refund";
      operationResponse = await refundVippsPayment(vippsReference, refundableValue, `refund-${order.id}`);
    }

    const updatedDetails = await fetchVippsPaymentDetails(vippsReference).catch(() => details);
    const statusAfter = operation === "refund" ? "REFUNDED" : getVippsPaymentStatus(updatedDetails);

    const { error: updateError } = await admin
      .from("orders")
      .update({
        status: "refunded",
        vipps_status: statusAfter,
        vipps_callback_payload: {
          refund: {
            operation,
            statusBefore,
            statusAfter,
            amountValue: operation === "refund" ? refundableValue : 0,
            operationResponse,
            detailsBefore: details,
            detailsAfter: updatedDetails,
          },
        },
      })
      .eq("id", order.id)
      .neq("status", "refunded");

    if (updateError) throw updateError;

    return new Response(JSON.stringify({ status: "refunded", operation, vipps_status: statusAfter }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    const status = message === "Unauthorized" ? 401 : message === "Forbidden" ? 403 : 500;
    console.error("Vipps refund error:", error);
    return new Response(JSON.stringify({ error: status === 500 ? "Vipps refund failed" : message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status,
    });
  }
});
