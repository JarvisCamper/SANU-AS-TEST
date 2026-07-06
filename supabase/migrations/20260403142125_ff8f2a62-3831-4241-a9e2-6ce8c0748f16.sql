
ALTER TABLE public.orders
  ADD COLUMN shipping_name text,
  ADD COLUMN shipping_address text,
  ADD COLUMN shipping_zip text,
  ADD COLUMN shipping_city text;
