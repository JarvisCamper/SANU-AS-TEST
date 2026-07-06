/// <reference path="../deno-edge.d.ts" />

// Shared helper to enqueue a transactional email onto the existing
// `transactional_emails` pgmq queue. `process-email-queue` sends it through
// the direct Zoho SMTP helper and runs any post-send DB actions declared here.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const FROM_ADDRESS = Deno.env.get("EMAIL_FROM") ?? "Sanu AS <kontakt@sanu.no>";

export type PostSendAction =
  | { type: "waitlist_notified"; waitlist_id: string; email: string }
  | { type: "contact_message_read"; contact_message_id: string };

export interface EnqueueEmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
  label: string;
  idempotencyKey: string;
  postSend?: PostSendAction;
  from?: string;
}

export async function enqueueTransactionalEmail(
  fn: string,
  opts: EnqueueEmailOptions,
): Promise<{ message_id: string; msg_id: number | null }> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) throw new Error("supabase_env_missing");

  const supabase = createClient(supabaseUrl, serviceKey);
  const message_id = crypto.randomUUID();

  const payload = {
    to: opts.to,
    from: opts.from ?? FROM_ADDRESS,
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
    purpose: "transactional",
    label: opts.label,
    idempotency_key: opts.idempotencyKey,
    message_id,
    queued_at: new Date().toISOString(),
    post_send: opts.postSend ?? null,
  };

  const { data, error } = await supabase.rpc("enqueue_email", {
    queue_name: "transactional_emails",
    payload,
  });

  if (error) {
    console.error(JSON.stringify({ fn, event: "enqueue_failed", message: error.message }));
    throw new Error(`enqueue_failed:${error.message}`);
  }

  console.log(JSON.stringify({ fn, event: "email_enqueued", message_id, label: opts.label }));
  return { message_id, msg_id: typeof data === "number" ? data : null };
}
