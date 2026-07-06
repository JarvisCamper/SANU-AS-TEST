-- Restore SELECT on stock to anon so the public product grid keeps working.
-- Exact stock is intentionally visible: it powers "Only X left" urgency UX
-- and the per-product quantity cap in the cart drawer.
GRANT SELECT (stock) ON public.products TO anon;