-- Remove direct public INSERT policies; both flows now go through service-role edge functions.

DROP POLICY IF EXISTS "Anyone can subscribe to newsletter" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "Anyone can join waitlist" ON public.waitlist;
DROP POLICY IF EXISTS "Validated waitlist inserts" ON public.waitlist;