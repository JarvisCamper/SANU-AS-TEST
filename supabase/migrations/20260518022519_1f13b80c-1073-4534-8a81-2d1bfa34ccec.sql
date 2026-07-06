-- 1. checkout_intents staging table (orders only created on successful payment)
CREATE TABLE public.checkout_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_session_id text UNIQUE,
  cart jsonb NOT NULL,
  customer jsonb NOT NULL,
  shipping jsonb,
  billing jsonb,
  promo_code text,
  discount_amount integer NOT NULL DEFAULT 0,
  is_gift boolean NOT NULL DEFAULT false,
  gift_message text,
  gift_fee integer NOT NULL DEFAULT 0,
  delivery_method text NOT NULL DEFAULT 'delivery',
  total integer NOT NULL,
  user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '2 hours')
);

ALTER TABLE public.checkout_intents ENABLE ROW LEVEL SECURITY;

-- No client policies: only service role (edge functions) accesses this table.
-- Admins can read for diagnostics:
CREATE POLICY "Admins can read checkout_intents"
  ON public.checkout_intents
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX checkout_intents_expires_at_idx ON public.checkout_intents (expires_at);

-- 2. Unique index on orders.stripe_session_id so concurrent webhook + verify-payment
--    cannot both create an order for the same Stripe session.
CREATE UNIQUE INDEX IF NOT EXISTS orders_stripe_session_id_unique
  ON public.orders (stripe_session_id)
  WHERE stripe_session_id IS NOT NULL;

-- 3. Update stock-decrement trigger to ALSO fire on INSERT when status='paid'
--    (orders are now inserted directly as 'paid' instead of pending->paid).
CREATE OR REPLACE FUNCTION public.decrement_stock_on_payment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  item record;
  current_stock int;
  new_stock_val int;
  should_decrement boolean := false;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'paid' THEN
    should_decrement := true;
  ELSIF TG_OP = 'UPDATE'
        AND NEW.status = 'paid'
        AND OLD.status IN ('pending', 'payment_review')
        AND OLD.status <> 'paid' THEN
    should_decrement := true;
  END IF;

  IF NOT should_decrement THEN
    RETURN NEW;
  END IF;

  PERFORM 1
  FROM public.products p
  JOIN public.order_items oi ON oi.product_id = p.id
  WHERE oi.order_id = NEW.id
  FOR UPDATE;

  FOR item IN
    SELECT oi.product_id, oi.quantity, p.stock, p.name
    FROM public.order_items oi
    JOIN public.products p ON p.id = oi.product_id
    WHERE oi.order_id = NEW.id
  LOOP
    IF item.stock < item.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for product % (have %, need %)',
        item.name, item.stock, item.quantity;
    END IF;
  END LOOP;

  FOR item IN
    SELECT oi.product_id, oi.quantity, p.stock AS old_stock
    FROM public.order_items oi
    JOIN public.products p ON p.id = oi.product_id
    WHERE oi.order_id = NEW.id
  LOOP
    current_stock := item.old_stock;
    new_stock_val := current_stock - item.quantity;

    UPDATE public.products
    SET stock = new_stock_val,
        stock_updated_at = now()
    WHERE id = item.product_id;

    INSERT INTO public.stock_movements (
      product_id, old_stock, new_stock, change_reason, source
    ) VALUES (
      item.product_id, current_stock, new_stock_val, 'Paid order', 'order_payment'
    );
  END LOOP;

  RETURN NEW;
END;
$function$;

-- Recreate triggers cleanly so both INSERT and UPDATE paths fire.
-- NOTE: order_items must be inserted BEFORE the orders row in the application flow;
--       because we now insert orders with status='paid' in one transaction, the
--       caller (stripe-webhook/verify-payment) must insert order_items first,
--       then the orders row, OR insert orders first and add a deferred call.
--       Simpler: stripe-webhook inserts order with status='pending_fulfillment',
--       inserts items, then UPDATEs status='paid' which uses the existing
--       UPDATE branch — no INSERT branch needed.
-- To keep this migration safe regardless of insertion order, we leave the
-- INSERT branch in place but the application will use the UPDATE path:
-- insert order (status='processing') -> insert items -> update status='paid'.

DROP TRIGGER IF EXISTS trg_decrement_stock_on_payment ON public.orders;
CREATE TRIGGER trg_decrement_stock_on_payment
  AFTER INSERT OR UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.decrement_stock_on_payment();

-- Update the UPDATE branch to also accept transitions from 'processing' -> 'paid'
-- (this is the path the new fulfillment flow will use).
CREATE OR REPLACE FUNCTION public.decrement_stock_on_payment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  item record;
  current_stock int;
  new_stock_val int;
  should_decrement boolean := false;
BEGIN
  IF TG_OP = 'UPDATE'
        AND NEW.status = 'paid'
        AND OLD.status IN ('pending', 'payment_review', 'processing')
        AND OLD.status <> 'paid' THEN
    should_decrement := true;
  END IF;

  IF NOT should_decrement THEN
    RETURN NEW;
  END IF;

  PERFORM 1
  FROM public.products p
  JOIN public.order_items oi ON oi.product_id = p.id
  WHERE oi.order_id = NEW.id
  FOR UPDATE;

  FOR item IN
    SELECT oi.product_id, oi.quantity, p.stock, p.name
    FROM public.order_items oi
    JOIN public.products p ON p.id = oi.product_id
    WHERE oi.order_id = NEW.id
  LOOP
    IF item.stock < item.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for product % (have %, need %)',
        item.name, item.stock, item.quantity;
    END IF;
  END LOOP;

  FOR item IN
    SELECT oi.product_id, oi.quantity, p.stock AS old_stock
    FROM public.order_items oi
    JOIN public.products p ON p.id = oi.product_id
    WHERE oi.order_id = NEW.id
  LOOP
    current_stock := item.old_stock;
    new_stock_val := current_stock - item.quantity;

    UPDATE public.products
    SET stock = new_stock_val,
        stock_updated_at = now()
    WHERE id = item.product_id;

    INSERT INTO public.stock_movements (
      product_id, old_stock, new_stock, change_reason, source
    ) VALUES (
      item.product_id, current_stock, new_stock_val, 'Paid order', 'order_payment'
    );
  END LOOP;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_decrement_stock_on_payment ON public.orders;
CREATE TRIGGER trg_decrement_stock_on_payment
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.decrement_stock_on_payment();