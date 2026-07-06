CREATE TABLE IF NOT EXISTS public.sales_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  document_number integer NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL DEFAULT now(),
  document_snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.sales_documents TO authenticated;
GRANT ALL ON public.sales_documents TO service_role;

ALTER TABLE public.sales_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Customers can read their own sales documents"
  ON public.sales_documents FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = sales_documents.order_id AND o.user_id = auth.uid()
    )
  );

REVOKE INSERT, UPDATE, DELETE ON public.sales_documents FROM anon, authenticated;