-- Storefront settings are public read / admin write so the homepage can use
-- editable banner text and a manually selected weekly favorite.
CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read app_settings" ON public.app_settings;
CREATE POLICY "Anyone can read app_settings"
  ON public.app_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can manage app_settings" ON public.app_settings;
CREATE POLICY "Admins can manage app_settings"
  ON public.app_settings FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.app_settings (key, value)
VALUES
  ('banner_intro_en', to_jsonb('Welcome to Sanu''s world!'::text)),
  ('banner_intro_no', to_jsonb('Velkommen til Sanus verden!'::text)),
  ('banner_body_en', to_jsonb('FREE SHIPPING when you buy three or more animals. HOME DELIVERY across Norway'::text)),
  ('banner_body_no', to_jsonb('GRATIS FRAKT ved kjøp av tre eller flere dyr HJEMMELEVERING over hele Norge'::text)),
  ('banner_deal_en', to_jsonb('Just 999 kr for 3 animals'::text)),
  ('banner_deal_no', to_jsonb('Bare 999 kr for 3 dyr'::text))
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.refresh_monthly_bestsellers()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  month_start timestamptz := date_trunc('month', now());
  next_month_start timestamptz := date_trunc('month', now()) + interval '1 month';
  sold_count integer := 0;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins can refresh bestsellers';
  END IF;

  WITH monthly_sales AS (
    SELECT
      oi.product_id,
      SUM(oi.quantity)::integer AS quantity_sold
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    JOIN public.products p ON p.id = oi.product_id
    WHERE o.status IN ('paid', 'shipped')
      AND o.created_at >= month_start
      AND o.created_at < next_month_start
      AND p.published = true
    GROUP BY oi.product_id
  ),
  best AS (
    SELECT product_id, quantity_sold
    FROM monthly_sales
    ORDER BY quantity_sold DESC, product_id
    LIMIT 1
  ),
  reset_products AS (
    UPDATE public.products
    SET is_bestseller = false
    WHERE is_bestseller = true
  ),
  mark_best AS (
    UPDATE public.products p
    SET is_bestseller = true
    FROM best
    WHERE p.id = best.product_id
    RETURNING best.quantity_sold
  )
  SELECT COALESCE(MAX(quantity_sold), 0) INTO sold_count FROM mark_best;

  RETURN sold_count;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_monthly_bestsellers() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.refresh_monthly_bestsellers() TO authenticated;

-- Refresh bestseller flags on the first day of every month. Supabase projects
-- support pg_cron; this block keeps local/dev databases from failing if cron is
-- unavailable.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;

  IF EXISTS (
    SELECT 1
    FROM pg_namespace n
    JOIN pg_proc p ON p.pronamespace = n.oid
    WHERE n.nspname = 'cron'
      AND p.proname = 'schedule'
  ) THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname = 'refresh-monthly-bestsellers';

    PERFORM cron.schedule(
      'refresh-monthly-bestsellers',
      '5 0 1 * *',
      'SELECT public.refresh_monthly_bestsellers();'
    );
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Could not schedule monthly bestseller refresh: %', SQLERRM;
END;
$$;
