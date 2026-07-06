
-- Add product_family column
ALTER TABLE public.products
  ADD COLUMN product_family text NOT NULL DEFAULT '';

-- Index for grouping
CREATE INDEX idx_products_product_family ON public.products (product_family);
