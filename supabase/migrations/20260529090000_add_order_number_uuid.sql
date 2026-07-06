ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS order_number uuid NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX IF NOT EXISTS orders_order_number_key
ON public.orders (order_number);
