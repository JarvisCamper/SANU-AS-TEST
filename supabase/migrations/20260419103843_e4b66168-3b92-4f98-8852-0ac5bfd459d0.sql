
CREATE OR REPLACE FUNCTION public.notify_waitlist_on_restock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  fn_url text;
  trigger_secret text;
  entry record;
BEGIN
  IF NOT (COALESCE(OLD.stock, 0) <= 0 AND NEW.stock > 0) THEN
    RETURN NEW;
  END IF;

  SELECT value INTO fn_url FROM public.app_config WHERE key = 'waitlist_notify_url';
  SELECT value INTO trigger_secret FROM public.app_config WHERE key = 'waitlist_trigger_secret';

  IF fn_url IS NULL OR trigger_secret IS NULL THEN
    RAISE WARNING 'Waitlist notify config missing; skipping restock notification';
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
