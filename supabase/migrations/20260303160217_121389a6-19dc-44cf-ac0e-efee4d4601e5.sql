
-- Remove product_group column and index
DROP INDEX IF EXISTS idx_products_product_group;
ALTER TABLE public.products DROP COLUMN IF EXISTS product_group;
