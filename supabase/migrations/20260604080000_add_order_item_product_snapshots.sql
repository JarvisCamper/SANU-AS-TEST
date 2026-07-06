ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS product_name text,
  ADD COLUMN IF NOT EXISTS product_color text,
  ADD COLUMN IF NOT EXISTS product_image_url text;

UPDATE public.order_items oi
SET
  product_name = COALESCE(oi.product_name, p.name),
  product_color = COALESCE(oi.product_color, p.color),
  product_image_url = COALESCE(oi.product_image_url, p.image_url)
FROM public.products p
WHERE oi.product_id = p.id;
