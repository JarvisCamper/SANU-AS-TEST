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
    SELECT w.id, w.email
    FROM public.waitlist w
    WHERE w.product_id = NEW.id
      AND w.notified = false
      AND COALESCE(w.status, 'waiting') = 'waiting'
  LOOP
    PERFORM net.http_post(
      url := fn_url,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-trigger-secret', trigger_secret
      ),
      body := jsonb_build_object(
        'email', entry.email,
        'productName', NEW.name,
        'waitlistId', entry.id
      )
    );
  END LOOP;

  RETURN NEW;
END;
$$;
