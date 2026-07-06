-- Promo codes table
CREATE TYPE public.discount_type AS ENUM ('percent', 'fixed');

CREATE TABLE public.promo_codes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  discount_type public.discount_type NOT NULL DEFAULT 'percent',
  discount_value INTEGER NOT NULL CHECK (discount_value > 0),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Force uppercase codes
CREATE OR REPLACE FUNCTION public.uppercase_promo_code()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.code = UPPER(TRIM(NEW.code));
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER promo_codes_uppercase
  BEFORE INSERT OR UPDATE ON public.promo_codes
  FOR EACH ROW EXECUTE FUNCTION public.uppercase_promo_code();

ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active promo codes are publicly readable"
  ON public.promo_codes FOR SELECT
  USING (active = true);

CREATE POLICY "Admins can read all promo codes"
  ON public.promo_codes FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert promo codes"
  ON public.promo_codes FOR INSERT
  TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update promo codes"
  ON public.promo_codes FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete promo codes"
  ON public.promo_codes FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Seed initial code
INSERT INTO public.promo_codes (code, discount_type, discount_value, active)
VALUES ('LIZO', 'percent', 10, true);

-- Extend orders
ALTER TABLE public.orders
  ADD COLUMN promo_code TEXT,
  ADD COLUMN discount_amount INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN is_gift BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN gift_message TEXT,
  ADD COLUMN gift_fee INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN delivery_method TEXT NOT NULL DEFAULT 'delivery',
  ADD COLUMN billing_same_as_shipping BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN billing_name TEXT,
  ADD COLUMN billing_address TEXT,
  ADD COLUMN billing_zip TEXT,
  ADD COLUMN billing_city TEXT,
  ADD COLUMN billing_phone TEXT;