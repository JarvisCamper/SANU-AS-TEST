WITH stripped AS (
  SELECT id, slug, regexp_replace(slug, '-[a-f0-9]{6}$', '') AS base, color
  FROM public.products
  WHERE slug ~ '-[a-f0-9]{6}$'
),
ranked AS (
  SELECT s.id, s.base, s.color,
    public.slugify(coalesce(s.color,'')) AS color_slug,
    row_number() OVER (PARTITION BY s.base ORDER BY s.id) AS rn,
    count(*) OVER (PARTITION BY s.base) AS cnt
  FROM stripped s
)
UPDATE public.products p
SET slug = CASE
  WHEN r.cnt = 1 THEN r.base
  WHEN r.color_slug <> '' THEN r.base || '-' || r.color_slug
  ELSE r.base || '-' || r.rn
END
FROM ranked r
WHERE p.id = r.id;