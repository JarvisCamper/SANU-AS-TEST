-- 1. Replace decrement_stock_on_payment with locking + oversell check + stock_movements logging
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
BEGIN
  -- Only act when transitioning into 'paid' from pending or payment_review
  IF NEW.status = 'paid'
     AND OLD.status IN ('pending', 'payment_review')
     AND OLD.status <> 'paid' THEN

    -- Lock all product rows for this order to prevent concurrent oversell
    PERFORM 1
    FROM public.products p
    JOIN public.order_items oi ON oi.product_id = p.id
    WHERE oi.order_id = NEW.id
    FOR UPDATE;

    -- Validate every line has enough stock first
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

    -- Decrement stock and log movement per line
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
  END IF;

  RETURN NEW;
END;
$function$;

-- 2. Replace restore_stock_on_refund with logging + timestamp
CREATE OR REPLACE FUNCTION public.restore_stock_on_refund()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  item record;
  current_stock int;
  new_stock_val int;
BEGIN
  IF NEW.status = 'refunded' AND OLD.status <> 'refunded' THEN

    PERFORM 1
    FROM public.products p
    JOIN public.order_items oi ON oi.product_id = p.id
    WHERE oi.order_id = NEW.id
    FOR UPDATE;

    FOR item IN
      SELECT oi.product_id, oi.quantity, p.stock AS old_stock
      FROM public.order_items oi
      JOIN public.products p ON p.id = oi.product_id
      WHERE oi.order_id = NEW.id
    LOOP
      current_stock := item.old_stock;
      new_stock_val := current_stock + item.quantity;

      UPDATE public.products
      SET stock = new_stock_val,
          stock_updated_at = now()
      WHERE id = item.product_id;

      INSERT INTO public.stock_movements (
        product_id, old_stock, new_stock, change_reason, source
      ) VALUES (
        item.product_id, current_stock, new_stock_val, 'Refunded order', 'order_refund'
      );
    END LOOP;
  END IF;

  RETURN NEW;
END;
$function$;

-- 3. Ensure BEFORE UPDATE trigger for stock decrement
DROP TRIGGER IF EXISTS trg_decrement_stock_on_payment ON public.orders;
CREATE TRIGGER trg_decrement_stock_on_payment
BEFORE UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.decrement_stock_on_payment();

-- Refund trigger (BEFORE UPDATE for consistency with abort-on-error semantics)
DROP TRIGGER IF EXISTS trg_restore_stock_on_refund ON public.orders;
CREATE TRIGGER trg_restore_stock_on_refund
BEFORE UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.restore_stock_on_refund();