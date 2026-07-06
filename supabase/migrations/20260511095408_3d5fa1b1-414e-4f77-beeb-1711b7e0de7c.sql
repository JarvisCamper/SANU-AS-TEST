ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS name_en text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS description_en text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS long_description_en text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS dimensions_en text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS care_instructions_en text[] NOT NULL DEFAULT '{}';