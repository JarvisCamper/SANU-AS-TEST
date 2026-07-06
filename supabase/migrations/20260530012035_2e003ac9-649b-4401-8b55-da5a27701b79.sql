CREATE TABLE IF NOT EXISTS public.admin_hidden_guest_customers (
  email text PRIMARY KEY,
  hidden_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  hidden_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_hidden_guest_customers ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON public.admin_hidden_guest_customers TO authenticated;
GRANT ALL ON public.admin_hidden_guest_customers TO service_role;

DROP POLICY IF EXISTS "Admins can read hidden guest customers" ON public.admin_hidden_guest_customers;
CREATE POLICY "Admins can read hidden guest customers"
  ON public.admin_hidden_guest_customers
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can hide guest customers" ON public.admin_hidden_guest_customers;
CREATE POLICY "Admins can hide guest customers"
  ON public.admin_hidden_guest_customers
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can unhide guest customers" ON public.admin_hidden_guest_customers;
CREATE POLICY "Admins can unhide guest customers"
  ON public.admin_hidden_guest_customers
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));