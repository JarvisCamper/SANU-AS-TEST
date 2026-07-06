
-- Function to decrement stock when order status changes to 'paid'
CREATE OR REPLACE FUNCTION public.decrement_stock_on_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Only trigger when status changes to 'paid'
  IF NEW.status = 'paid' AND OLD.status != 'paid' THEN
    UPDATE public.products p
    SET stock = GREATEST(p.stock - oi.quantity, 0)
    FROM public.order_items oi
    WHERE oi.order_id = NEW.id
      AND p.id = oi.product_id;
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger on orders table
CREATE TRIGGER trg_decrement_stock_on_payment
AFTER UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.decrement_stock_on_payment();
