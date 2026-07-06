CREATE TABLE IF NOT EXISTS public.promo_code_usages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promo_code_id uuid NOT NULL REFERENCES public.promo_codes(id) ON DELETE CASCADE,
  customer_email text NOT NULL,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  used_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT promo_code_usages_unique UNIQUE (promo_code_id, customer_email)
);

CREATE INDEX IF NOT EXISTS promo_code_usages_email_idx
  ON public.promo_code_usages(customer_email);

ALTER TABLE public.promo_code_usages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read promo code usages"
  ON public.promo_code_usages FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));