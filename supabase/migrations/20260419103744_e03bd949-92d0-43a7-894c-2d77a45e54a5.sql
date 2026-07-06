
-- Enable extensions for HTTP calls from triggers
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Private config table to hold the function URL and service-role key
-- (values inserted separately via data tool, not in this migration)
CREATE TABLE IF NOT EXISTS public.app_config (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;

-- Only admins can read/write config; trigger functions use SECURITY DEFINER
DROP POLICY IF EXISTS "Admins can read app_config" ON public.app_config;
CREATE POLICY "Admins can read app_config"
  ON public.app_config FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can manage app_config" ON public.app_config;
CREATE POLICY "Admins can manage app_config"
  ON public.app_config FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Trigger function: when a product's stock goes from 0 to >0,
-- send notification to all un-notified waitlist entries and mark them notified.
-- Atomic: marks notified BEFORE dispatching (prevents duplicate sends if trigger fires twice).
CREATE OR REPLACE FUNCTION public.notify_waitlist_on_restock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  fn_url text;
  service_key text;
  entry record;
BEGIN
  -- Only fire when stock transitions from 0 (or negative) to positive
  IF NOT (COALESCE(OLD.stock, 0) <= 0 AND NEW.stock > 0) THEN
    RETURN NEW;
  END IF;

  -- Load config
  SELECT value INTO fn_url FROM public.app_config WHERE key = 'waitlist_notify_url';
  SELECT value INTO service_key FROM public.app_config WHERE key = 'service_role_key';

  IF fn_url IS NULL OR service_key IS NULL THEN
    RAISE WARNING 'Waitlist notify config missing; skipping restock notification';
    RETURN NEW;
  END IF;

  -- Loop over un-notified waitlist entries for this product, mark notified, then dispatch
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
        'Authorization', 'Bearer ' || service_key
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

DROP TRIGGER IF EXISTS trg_notify_waitlist_on_restock ON public.products;
CREATE TRIGGER trg_notify_waitlist_on_restock
  AFTER UPDATE OF stock ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_waitlist_on_restock();
