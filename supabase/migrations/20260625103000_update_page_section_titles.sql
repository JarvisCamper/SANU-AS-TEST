UPDATE public.page_sections
SET
  title_no = 'Laget av',
  title_en = 'Made by',
  updated_at = now()
WHERE key = 'partners';

UPDATE public.page_sections
SET
  title_no = 'Finn Sanu hos',
  title_en = 'Find Sanu at',
  updated_at = now()
WHERE key = 'find_us';