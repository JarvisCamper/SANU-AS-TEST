DROP POLICY IF EXISTS "Products are publicly readable" ON public.products;

CREATE POLICY "Published products are publicly readable"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (published = true);

CREATE POLICY "Admins can read all products"
  ON public.products FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));