
-- Add auto-incrementing sale number
CREATE SEQUENCE IF NOT EXISTS public.sale_number_seq START WITH 1001;

ALTER TABLE public.orders ADD COLUMN sale_number INTEGER UNIQUE;

-- Trigger to auto-assign sale_number on insert
CREATE OR REPLACE FUNCTION public.assign_sale_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  IF NEW.sale_number IS NULL THEN
    NEW.sale_number := nextval('public.sale_number_seq');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_assign_sale_number
BEFORE INSERT ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.assign_sale_number();

-- Backfill existing orders with sale numbers
UPDATE public.orders SET sale_number = nextval('public.sale_number_seq') WHERE sale_number IS NULL;
