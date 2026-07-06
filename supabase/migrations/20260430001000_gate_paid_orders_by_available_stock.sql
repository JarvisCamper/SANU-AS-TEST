-- Prevent overselling when multiple Stripe checkout sessions exist for the same item.
-- The paid transition locks current product rows, verifies stock, then decrements.
DROP TRIGGER IF EXISTS trg_decrement_stock_on_payment ON public.orders;

CREATE OR REPLACE FUNCTION public.decrement_stock_on_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  item record;
  item_count integer;
BEGIN
  IF OLD.status IN ('pending', 'payment_review') AND NEW.status = 'paid' THEN
    SELECT count(*) INTO item_count
    FROM public.order_items
    WHERE order_id = NEW.id;

    IF item_count = 0 THEN
      RAISE EXCEPTION 'Cannot mark order % as paid because it has no items', NEW.id;
    END IF;

    FOR item IN
      SELECT p.id, p.name, p.stock, requested.quantity
      FROM public.products p
      JOIN (
        SELECT product_id, sum(quantity)::integer AS quantity
        FROM public.order_items
        WHERE order_id = NEW.id
        GROUP BY product_id
      ) requested ON requested.product_id = p.id
      FOR UPDATE OF p
    LOOP
      IF item.stock < item.quantity THEN
        RAISE EXCEPTION 'Insufficient stock for product %: requested %, available %',
          item.name, item.quantity, item.stock;
      END IF;
    END LOOP;

    UPDATE public.products p
    SET
      stock = p.stock - requested.quantity,
      stock_updated_at = now()
    FROM (
      SELECT product_id, sum(quantity)::integer AS quantity
      FROM public.order_items
      WHERE order_id = NEW.id
      GROUP BY product_id
    ) requested
    WHERE p.id = requested.product_id;

    INSERT INTO public.stock_movements (product_id, old_stock, new_stock, change_reason, source)
    SELECT
      p.id,
      p.stock + requested.quantity,
      p.stock,
      'Paid order',
      'order_payment'
    FROM public.products p
    JOIN (
      SELECT product_id, sum(quantity)::integer AS quantity
      FROM public.order_items
      WHERE order_id = NEW.id
      GROUP BY product_id
    ) requested ON requested.product_id = p.id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_decrement_stock_on_payment
BEFORE UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.decrement_stock_on_payment();
