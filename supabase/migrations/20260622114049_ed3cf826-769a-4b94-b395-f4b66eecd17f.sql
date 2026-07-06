
CREATE TABLE public.page_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  title_no text NOT NULL DEFAULT '',
  title_en text NOT NULL DEFAULT '',
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.page_sections TO anon, authenticated;
GRANT ALL ON public.page_sections TO service_role;
ALTER TABLE public.page_sections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view page sections" ON public.page_sections FOR SELECT USING (true);
CREATE POLICY "Admins manage page sections" ON public.page_sections FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_page_sections_updated_at BEFORE UPDATE ON public.page_sections
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.page_section_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES public.page_sections(id) ON DELETE CASCADE,
  image_url text NOT NULL DEFAULT '',
  link_url text,
  alt text NOT NULL DEFAULT '',
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.page_section_items TO anon, authenticated;
GRANT ALL ON public.page_section_items TO service_role;
ALTER TABLE public.page_section_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view page section items" ON public.page_section_items FOR SELECT USING (true);
CREATE POLICY "Admins manage page section items" ON public.page_section_items FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_page_section_items_section ON public.page_section_items(section_id, sort);

CREATE TRIGGER trg_page_section_items_updated_at BEFORE UPDATE ON public.page_section_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed the two starter groups
INSERT INTO public.page_sections (key, title_no, title_en, sort) VALUES
  ('partners', 'Laget av', 'Made by', 0),
  ('find_us', 'Finn Sanu hos', 'Find Sanu at', 1)
ON CONFLICT (key) DO NOTHING;
