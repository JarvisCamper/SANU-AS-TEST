
-- Create category enum
CREATE TYPE public.product_category AS ENUM ('baby', 'dog');

-- Add category column with default 'baby'
ALTER TABLE public.products ADD COLUMN category public.product_category NOT NULL DEFAULT 'baby';

-- Set dog products
UPDATE public.products SET category = 'dog' WHERE id IN (
  'd331ed84-6070-41c8-867d-6922893d04e1',  -- Nilo geiten
  'd04f5a62-668e-424d-8685-5643b9a715ac'   -- Fisken Swims
);
