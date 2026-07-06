CREATE POLICY "Users can read orders by their email"
ON public.orders FOR SELECT TO authenticated
USING (
  customer_email IS NOT NULL
  AND lower(customer_email) = lower(coalesce((auth.jwt() ->> 'email'), ''))
);

CREATE POLICY "Users can read order items by their email"
ON public.order_items FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id
      AND o.customer_email IS NOT NULL
      AND lower(o.customer_email) = lower(coalesce((auth.jwt() ->> 'email'), ''))
  )
);