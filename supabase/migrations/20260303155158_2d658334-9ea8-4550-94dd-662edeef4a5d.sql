
-- Create enum for product collections
CREATE TYPE public.product_collection AS ENUM ('safari', 'nordisk');

-- Add new columns to products
ALTER TABLE public.products
  ADD COLUMN collection public.product_collection NOT NULL DEFAULT 'safari',
  ADD COLUMN color text NOT NULL DEFAULT '',
  ADD COLUMN product_group text NOT NULL DEFAULT '';

-- Index for efficient grouping
CREATE INDEX idx_products_product_group ON public.products (product_group);
CREATE INDEX idx_products_collection ON public.products (collection);
