ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS public_status text NOT NULL DEFAULT 'available';

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_public_status_check;

ALTER TABLE public.products
  ADD CONSTRAINT products_public_status_check
  CHECK (public_status IN ('available', 'coming_soon'));
