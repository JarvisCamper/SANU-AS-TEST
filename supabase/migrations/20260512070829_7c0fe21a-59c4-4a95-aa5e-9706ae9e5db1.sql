ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_provider text NOT NULL DEFAULT 'stripe',
  ADD COLUMN IF NOT EXISTS vipps_order_id text,
  ADD COLUMN IF NOT EXISTS vipps_transaction_id text,
  ADD COLUMN IF NOT EXISTS vipps_status text,
  ADD COLUMN IF NOT EXISTS vipps_callback_payload jsonb;

CREATE INDEX IF NOT EXISTS idx_orders_vipps_order_id
  ON public.orders (vipps_order_id)
  WHERE vipps_order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_payment_provider
  ON public.orders (payment_provider);