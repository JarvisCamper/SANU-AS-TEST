-- Add a safe, public-friendly in_stock flag
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS in_stock boolean
  GENERATED ALWAYS AS (stock > 0) STORED;

-- Revoke the exact stock count from anonymous visitors.
-- Authenticated customers and admins (also authenticated) keep access.
REVOKE SELECT (stock) ON public.products FROM anon;