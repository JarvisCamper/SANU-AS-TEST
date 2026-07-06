-- Keep inventory metadata and movement history in sync when refunded orders return stock.
CREATE OR REPLACE FUNCTION public.restore_stock_on_refund()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.status = 'refunded' AND OLD.status != 'refunded' THEN
    UPDATE public.products p
    SET
      stock = p.stock + oi.quantity,
      stock_updated_at = now()
    FROM public.order_items oi
    WHERE oi.order_id = NEW.id
      AND p.id = oi.product_id;

    INSERT INTO public.stock_movements (product_id, old_stock, new_stock, change_reason, source)
    SELECT
      p.id,
      p.stock - oi.quantity,
      p.stock,
      'Refunded order',
      'order_refund'
    FROM public.products p
    JOIN public.order_items oi ON oi.product_id = p.id
    WHERE oi.order_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;
