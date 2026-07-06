
-- Add notified_at timestamp and a status field to waitlist
ALTER TABLE public.waitlist ADD COLUMN notified_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.waitlist ADD COLUMN status TEXT NOT NULL DEFAULT 'waiting';
-- status values: 'waiting', 'notified', 'sold', 'no_purchase'

-- Backfill existing notified entries
UPDATE public.waitlist SET status = 'notified', notified_at = now() WHERE notified = true;
