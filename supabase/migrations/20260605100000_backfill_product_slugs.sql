-- Ensure every product has a human-readable URL slug, and keep future rows
-- from falling back to raw UUIDs in storefront links.

CREATE OR REPLACE FUNCTION public.generate_product_slug()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base text;
  candidate text;
  n int := 1;
BEGIN
  IF NEW.slug IS NOT NULL AND length(trim(NEW.slug)) > 0 THEN
    NEW.slug := public.slugify(NEW.slug);
    RETURN NEW;
  END IF;

  base := public.slugify(coalesce(NEW.name, '') || '-' || coalesce(NEW.color, ''));
  IF base = '' THEN
    base := 'produkt';
  END IF;

  candidate := base;
  WHILE EXISTS (
    SELECT 1
    FROM public.products
    WHERE slug = candidate
      AND id IS DISTINCT FROM NEW.id
  ) LOOP
    n := n + 1;
    candidate := base || '-' || n;
  END LOOP;

  NEW.slug := candidate;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_product_slug ON public.products;
CREATE TRIGGER set_product_slug
  BEFORE INSERT OR UPDATE OF slug, name, color ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_product_slug();

-- This intentionally sets slug to NULL so the trigger above regenerates each
-- missing or old UUID/hash-suffixed slug with the same collision handling used
-- for new products.
UPDATE public.products
SET slug = NULL
WHERE slug IS NULL
  OR length(trim(slug)) = 0
  OR slug ~* '-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  OR slug ~* '-[0-9a-f]{7,}$';
