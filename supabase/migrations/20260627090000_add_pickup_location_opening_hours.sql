ALTER TABLE public.pickup_locations
  ADD COLUMN IF NOT EXISTS opening_hours text;
