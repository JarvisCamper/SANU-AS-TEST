
-- 1. Drop permissive INSERT policies on orders and order_items
DROP POLICY IF EXISTS "Anyone can create orders" ON public.orders;
DROP POLICY IF EXISTS "Anyone can create order items" ON public.order_items;

-- 2. Replace with restrictive policies that only allow service_role (edge functions)
-- Since service_role bypasses RLS entirely, we simply remove the open INSERT policies.
-- No new INSERT policy needed — edge functions use service_role_key which bypasses RLS.

-- 3. Secure waitlist: only allow insert if email looks valid (basic check) and rate-limit via unique constraint
-- The unique constraint on (product_id, email) already exists from the 23505 error handling.
-- Drop the fully open policy and add a slightly more restrictive one.
DROP POLICY IF EXISTS "Anyone can insert waitlist entries" ON public.waitlist;

-- Allow waitlist inserts but only for non-empty emails (basic server-side guard)
CREATE POLICY "Validated waitlist inserts" ON public.waitlist
FOR INSERT TO anon, authenticated
WITH CHECK (
  email IS NOT NULL 
  AND length(trim(email)) > 5 
  AND email LIKE '%_@_%.__%'
);
