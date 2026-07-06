
-- Create waitlist table for out-of-stock notifications
CREATE TABLE public.waitlist (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  notified BOOLEAN NOT NULL DEFAULT false,
  UNIQUE(product_id, email)
);

-- Enable RLS
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

-- Anyone can sign up for waitlist
CREATE POLICY "Anyone can insert waitlist entries"
ON public.waitlist FOR INSERT
WITH CHECK (true);

-- Admins can read waitlist
CREATE POLICY "Admins can read waitlist"
ON public.waitlist FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Admins can update waitlist (mark as notified)
CREATE POLICY "Admins can update waitlist"
ON public.waitlist FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));
