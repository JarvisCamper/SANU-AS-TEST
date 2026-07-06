ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS payment_provider text,
ADD COLUMN IF NOT EXISTS vipps_order_id text,
ADD COLUMN IF NOT EXISTS vipps_transaction_id text,
ADD COLUMN IF NOT EXISTS vipps_status text,
ADD COLUMN IF NOT EXISTS vipps_callback_payload jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS orders_vipps_order_id_idx
ON public.orders (vipps_order_id)
WHERE vipps_order_id IS NOT NULL;
