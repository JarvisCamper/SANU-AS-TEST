-- Column (safe re-run)
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS slug text;

-- Unique index (safe re-run)
CREATE UNIQUE INDEX IF NOT EXISTS products_slug_unique_idx
  ON public.products(slug) WHERE slug IS NOT NULL;

-- Shared normalizer — single source of truth
CREATE OR REPLACE FUNCTION public.slugify(input text)
RETURNS text LANGUAGE plpgsql IMMUTABLE
SET search_path = public
AS $$
DECLARE s text;
BEGIN
  s := lower(coalesce(input, ''));
  s := replace(s, 'æ', 'ae');
  s := replace(s, 'ø', 'o');
  s := replace(s, 'å', 'a');
  s := regexp_replace(s, '[^a-z0-9]+', '-', 'g');
  s := regexp_replace(s, '^-+|-+$', '', 'g');
  RETURN s;
END;
$$;

-- INSERT-only trigger function (collision-safe)
CREATE OR REPLACE FUNCTION public.generate_product_slug()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE base text; candidate text; n int := 1;
BEGIN
  IF NEW.slug IS NOT NULL AND length(trim(NEW.slug)) > 0 THEN
    RETURN NEW;
  END IF;
  base := public.slugify(coalesce(NEW.name,'') || '-' || coalesce(NEW.color,''));
  IF base = '' THEN base := 'produkt'; END IF;
  candidate := base;
  WHILE EXISTS (SELECT 1 FROM public.products WHERE slug = candidate) LOOP
    n := n + 1;
    candidate := base || '-' || n;
  END LOOP;
  NEW.slug := candidate;
  RETURN NEW;
END;
$$;

-- Drop-then-create trigger (safe re-run)
DROP TRIGGER IF EXISTS set_product_slug ON public.products;
CREATE TRIGGER set_product_slug
  BEFORE INSERT ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.generate_product_slug();