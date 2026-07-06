import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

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

const SENDER = {
  name: "Sanu AS",
  addressLine: "Geitmyrsveien 73D",
  postalCode: "0455",
  city: "OSLO",
  countryCode: "NO",
  contact: {
    name: "Sanu AS",
    email: "sanu.as.no@gmail.com",
    phoneNumber: "+4792253060",
  },
  vatNumber: "936706525",
};

function isAuthorizedInternalRequest(req: Request): boolean {
  const authHeader = req.headers.get("authorization");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!authHeader || !serviceRoleKey) return false;

  return authHeader === `Bearer ${serviceRoleKey}`;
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

    const BRING_API_UID = Deno.env.get("BRING_API_UID");
    const BRING_API_KEY = Deno.env.get("BRING_API_KEY");
    const BRING_CUSTOMER_NUMBER = Deno.env.get("BRING_CUSTOMER_NUMBER");

    if (!BRING_API_UID || !BRING_API_KEY || !BRING_CUSTOMER_NUMBER) {
      throw new Error("Missing Bring API credentials");
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("*")
      .eq("id", order_id)
      .single();

    if (orderError || !order) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 404,
      });
    }

    if (order.shipping_label_url) {
      return new Response(
        JSON.stringify({
          status: "already_created",
          url: order.shipping_label_url,
          tracking_url: order.tracking_url ?? null,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        },
      );
    }

    const now = new Date().toISOString();

    const bookingPayload = {
      schemaVersion: 1,
      consignments: [
        {
          shippingDateTime: now,
          product: {
            id: "PAKKE_I_POSTKASSEN",
            customerNumber: BRING_CUSTOMER_NUMBER,
          },
          parties: {
            sender: {
              name: SENDER.name,
              addressLine: SENDER.addressLine,
              postalCode: SENDER.postalCode,
              city: SENDER.city,
              countryCode: SENDER.countryCode,
              contact: SENDER.contact,
              reference: order.order_number || order.id,
            },
            recipient: {
              name: order.shipping_name || order.customer_name,
              addressLine: order.shipping_address || order.customer_address,
              postalCode: order.shipping_zip || order.customer_zip,
              city: (order.shipping_city || order.customer_city).toUpperCase(),
              countryCode: "NO",
              contact: {
                name: order.shipping_name || order.customer_name,
                email: order.customer_email,
                phoneNumber: order.customer_phone,
              },
            },
          },
          packages: [
            {
              weightInKg: 0.5,
              goodsDescription: "Kosedyr / Stuffed animals",
            },
          ],
        },
      ],
    };

    console.log("Bring booking request:", JSON.stringify(bookingPayload));

    const bringResponse = await fetch("https://api.bring.com/booking/api/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Mybring-API-Uid": BRING_API_UID,
        "X-Mybring-API-Key": BRING_API_KEY,
        "X-Bring-Client-URL": "https://sanu.no",
      },
      body: JSON.stringify(bookingPayload),
    });

    let bringData: any = null;
    try {
      bringData = await bringResponse.json();
    } catch {
      bringData = null;
    }

    console.log("Bring booking response:", JSON.stringify(bringData));

    if (!bringResponse.ok) {
      throw new Error(`Bring API error ${bringResponse.status}`);
    }

    if (bringData?.consignments?.[0]?.errors?.length > 0) {
      throw new Error("Bring booking returned validation errors");
    }

    const confirmation = bringData?.consignments?.[0]?.confirmation;
    if (!confirmation) {
      throw new Error("No confirmation in Bring response");
    }

    const labelUrl = confirmation.links?.labels || confirmation.labels?.link || null;
    const trackingUrl = confirmation.links?.tracking || null;
    const consignmentNumber = confirmation.consignmentNumber || null;

    const { data: updatedRows, error: updateError } = await supabaseAdmin
      .from("orders")
      .update({
        shipping_label_url: labelUrl,
        tracking_url: trackingUrl,
      })
      .eq("id", order_id)
      .is("shipping_label_url", null)
      .select("id");

    if (updateError) {
      throw updateError;
    }

    const wasUpdated = !!updatedRows && updatedRows.length > 0;

    if (!wasUpdated) {
      const { data: latestOrder, error: latestOrderError } = await supabaseAdmin
        .from("orders")
        .select("shipping_label_url, tracking_url")
        .eq("id", order_id)
        .single();

      if (latestOrderError || !latestOrder) {
        throw latestOrderError || new Error("Failed to fetch latest shipping state");
      }

      return new Response(
        JSON.stringify({
          status: "already_created",
          url: latestOrder.shipping_label_url,
          tracking_url: latestOrder.tracking_url,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        },
      );
    }

    return new Response(
      JSON.stringify({
        status: "created",
        label_url: labelUrl,
        tracking_url: trackingUrl,
        consignment_number: consignmentNumber,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      },
    );
  } catch (error) {
    console.error("Shipping label error:", error);

    const message = error instanceof Error ? error.message : "Internal server error";

    return new Response(JSON.stringify({ error: message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
