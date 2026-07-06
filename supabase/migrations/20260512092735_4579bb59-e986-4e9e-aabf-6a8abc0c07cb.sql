-- 1. Collections table
CREATE TABLE public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  label text NOT NULL,
  label_en text NOT NULL DEFAULT '',
  icon text NOT NULL DEFAULT 'Package',
  sort_order int NOT NULL DEFAULT 100,
  is_protected boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER collections_set_updated_at
BEFORE UPDATE ON public.collections
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. Seed protected collections
INSERT INTO public.collections (slug, label, label_en, icon, sort_order, is_protected) VALUES
  ('safari',  'Safari',  'Safari', 'TreePalm',  10, true),
  ('nordisk', 'Nordisk', 'Nordic', 'Snowflake', 20, true);

-- 3. Convert products.collection from enum to text and add FK
ALTER TABLE public.products
  ALTER COLUMN collection DROP DEFAULT,
  ALTER COLUMN collection TYPE text USING collection::text,
  ALTER COLUMN collection SET DEFAULT 'safari';

DROP TYPE IF EXISTS public.product_collection;

ALTER TABLE public.products
  ADD CONSTRAINT products_collection_fkey
  FOREIGN KEY (collection) REFERENCES public.collections(slug)
  ON UPDATE CASCADE ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_products_collection ON public.products(collection);

-- 4. RLS
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Collections are publicly readable"
ON public.collections FOR SELECT
USING (true);

CREATE POLICY "Admins can insert collections"
ON public.collections FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update collections"
ON public.collections FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete collections"
ON public.collections FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- 5. Protect system collections at DB level
CREATE OR REPLACE FUNCTION public.protect_system_collections()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.is_protected THEN
      RAISE EXCEPTION 'Cannot delete protected collection "%"', OLD.slug
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.is_protected THEN
      IF NEW.slug IS DISTINCT FROM OLD.slug THEN
        RAISE EXCEPTION 'Cannot rename slug of protected collection "%"', OLD.slug
          USING ERRCODE = 'check_violation';
      END IF;
      IF NEW.is_protected = false THEN
        RAISE EXCEPTION 'Cannot unprotect system collection "%"', OLD.slug
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER collections_protect_system
BEFORE UPDATE OR DELETE ON public.collections
FOR EACH ROW EXECUTE FUNCTION public.protect_system_collections();