
-- 1. Drop public INSERT policies on sensitive tables
DROP POLICY IF EXISTS "Anyone can submit contact form" ON public.contact_messages;
DROP POLICY IF EXISTS "Validated waitlist inserts" ON public.waitlist;

-- 2. Add DB-level CHECK constraints (defense-in-depth)
ALTER TABLE public.contact_messages
  ADD CONSTRAINT contact_messages_name_len CHECK (char_length(name) BETWEEN 1 AND 100),
  ADD CONSTRAINT contact_messages_email_len CHECK (char_length(email) BETWEEN 5 AND 255),
  ADD CONSTRAINT contact_messages_email_fmt CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  ADD CONSTRAINT contact_messages_message_len CHECK (char_length(message) BETWEEN 1 AND 2000);

ALTER TABLE public.waitlist
  ADD CONSTRAINT waitlist_email_len CHECK (char_length(email) BETWEEN 5 AND 255),
  ADD CONSTRAINT waitlist_email_fmt CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');

-- 3. Rate-limit table for public form edge functions (per IP-hash, per minute window)
CREATE TABLE IF NOT EXISTS public.public_form_rate_limit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint text NOT NULL,
  ip_hash text NOT NULL,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 1,
  UNIQUE (endpoint, ip_hash, window_started_at)
);
CREATE INDEX IF NOT EXISTS idx_public_form_rate_limit_lookup
  ON public.public_form_rate_limit (endpoint, ip_hash, window_started_at DESC);

ALTER TABLE public.public_form_rate_limit ENABLE ROW LEVEL SECURITY;
-- No policies: only service_role (bypasses RLS) may use this table

-- 4. Move waitlist trigger secrets from app_config into Vault
DO $$
DECLARE
  v_secret text;
  v_url text;
BEGIN
  SELECT value INTO v_secret FROM public.app_config WHERE key = 'waitlist_trigger_secret';
  SELECT value INTO v_url    FROM public.app_config WHERE key = 'waitlist_notify_url';

  IF v_secret IS NOT NULL THEN
    -- create_secret is idempotent on name? Use upsert pattern.
    IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'waitlist_trigger_secret') THEN
      PERFORM vault.create_secret(v_secret, 'waitlist_trigger_secret', 'Shared HMAC for restock notify trigger');
    END IF;
  END IF;

  IF v_url IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'waitlist_notify_url') THEN
      PERFORM vault.create_secret(v_url, 'waitlist_notify_url', 'Edge function URL invoked on restock');
    END IF;
  END IF;
END $$;

-- Remove the secrets from the publicly-structured app_config table
DELETE FROM public.app_config WHERE key IN ('waitlist_trigger_secret', 'waitlist_notify_url');

-- 5. Update restock trigger function to read from Vault
CREATE OR REPLACE FUNCTION public.notify_waitlist_on_restock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, vault
AS $$
DECLARE
  fn_url text;
  trigger_secret text;
  entry record;
BEGIN
  IF NOT (COALESCE(OLD.stock, 0) <= 0 AND NEW.stock > 0) THEN
    RETURN NEW;
  END IF;

  SELECT decrypted_secret INTO fn_url
    FROM vault.decrypted_secrets WHERE name = 'waitlist_notify_url' LIMIT 1;
  SELECT decrypted_secret INTO trigger_secret
    FROM vault.decrypted_secrets WHERE name = 'waitlist_trigger_secret' LIMIT 1;

  IF fn_url IS NULL OR trigger_secret IS NULL THEN
    RAISE WARNING 'Waitlist notify Vault secret missing; skipping restock notification';
    RETURN NEW;
  END IF;

  FOR entry IN
    UPDATE public.waitlist w
    SET notified = true,
        notified_at = now(),
        status = 'notified'
    WHERE w.product_id = NEW.id
      AND w.notified = false
    RETURNING w.id, w.email
  LOOP
    PERFORM net.http_post(
      url := fn_url,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-trigger-secret', trigger_secret
      ),
      body := jsonb_build_object(
        'email', entry.email,
        'productName', NEW.name
      )
    );
  END LOOP;

  RETURN NEW;
END;
$$;
