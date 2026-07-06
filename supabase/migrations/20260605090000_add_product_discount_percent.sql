ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS discount_percent integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_discount_percent_check'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_discount_percent_check
      CHECK (discount_percent >= 0 AND discount_percent <= 100);
  END IF;
END $$;
