DROP POLICY IF EXISTS "Anyone can read app_settings" ON public.app_settings;

CREATE POLICY "Public can read storefront settings"
ON public.app_settings
FOR SELECT
USING (
  key LIKE 'banner_%'
  OR key = 'featured_product_id'
);