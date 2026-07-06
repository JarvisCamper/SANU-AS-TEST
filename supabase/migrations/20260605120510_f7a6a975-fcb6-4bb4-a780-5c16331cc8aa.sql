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
    SELECT 1 FROM public.products
    WHERE slug = candidate AND id IS DISTINCT FROM NEW.id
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
  BEFORE INSERT OR UPDATE OF slug ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_product_slug();

WITH missing AS (
  SELECT id, public.slugify(coalesce(name, '') || '-' || coalesce(color, '')) AS base
  FROM public.products
  WHERE slug IS NULL OR length(trim(slug)) = 0
),
ranked AS (
  SELECT id,
    CASE WHEN base = '' THEN 'produkt' ELSE base END AS base,
    row_number() OVER (PARTITION BY CASE WHEN base = '' THEN 'produkt' ELSE base END ORDER BY id) AS rn
  FROM missing
),
candidates AS (
  SELECT id, CASE WHEN rn = 1 THEN base ELSE base || '-' || rn END AS candidate
  FROM ranked
)
UPDATE public.products p
SET slug = c.candidate
FROM candidates c
WHERE p.id = c.id
  AND NOT EXISTS (
    SELECT 1 FROM public.products existing
    WHERE existing.slug = c.candidate AND existing.id IS DISTINCT FROM p.id
  );