-- Immutable accounting copy of each sales document.  The order keeps the
-- operational data; this table preserves exactly what was issued to the buyer.
CREATE TABLE IF NOT EXISTS public.sales_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  document_number integer NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL DEFAULT now(),
  document_snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.sales_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Customers can read their own sales documents"
  ON public.sales_documents FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = sales_documents.order_id AND o.user_id = auth.uid()
    )
  );

GRANT SELECT ON public.sales_documents TO authenticated;
GRANT ALL ON public.sales_documents TO service_role;

-- Accounting documents must be append-only.  Only the service role can create
-- the first copy; neither customers nor admins can alter or delete it later.
REVOKE INSERT, UPDATE, DELETE ON public.sales_documents FROM anon, authenticated;
