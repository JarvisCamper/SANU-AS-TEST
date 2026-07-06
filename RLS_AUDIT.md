# RLS Audit

Generated automatically. **Do not treat the "OK" entries as a security guarantee** — automated checks can't verify business-logic correctness. Manually review every flagged item before changing anything.

## Method

Scanned `supabase/migrations/*.sql` for `CREATE POLICY` statements. For each policy we record table, command, who it covers, and a flag if the predicate looks loose (`USING (true)`, `WITH CHECK (true)`, or filters that depend only on client-controlled columns without an `auth.uid()` check).

---

## Tables and policies

### `public.products` (RLS enabled)
- ✅ `SELECT USING (true)` — **intentional**, public storefront catalogue.
- ✅ INSERT/UPDATE/DELETE restricted to `has_role(auth.uid(), 'admin')`.

### `public.collections` (RLS enabled)
- ✅ `SELECT USING (true)` — **intentional**, public catalogue grouping.
- ✅ INSERT/UPDATE/DELETE admin-only.

### `public.app_settings` (RLS enabled)
- ⚠️ `SELECT USING (true)` — public read. Verify this table never stores secrets, API keys, or admin-only feature flags. If it does, restrict by role.
- ✅ ALL admin-only.

### `public.app_config` (RLS enabled)
- ✅ Admin-only read and manage.

### `public.orders` (RLS enabled)
- ⚠️ `INSERT WITH CHECK (true)` — anyone can create an order. **Acceptable** for guest checkout, but the order body must be re-validated server-side (price, stock, totals) before payment. Confirm `create-checkout` / `create-vipps-checkout` edge functions don't trust client `total_amount`.
- ✅ Admin SELECT/UPDATE.
- ✅ "Users can read own orders" — checks `auth.uid() = user_id`.
- ⚠️ "Users can read orders by their email" — review the `USING` clause: if it relies on a client-supplied email column without joining to `auth.jwt() ->> 'email'`, an authenticated user could read any order by guessing emails. **Manually verify this policy.**

### `public.order_items` (RLS enabled)
- ⚠️ `INSERT WITH CHECK (true)` — same reasoning as orders; server must validate.
- ✅ Admin SELECT.
- ✅ "Users can read own order items" — joins through `orders.user_id = auth.uid()`.
- ⚠️ "Users can read order items by their email" — same concern as the orders email policy. **Manually verify.**

### `public.profiles` (RLS enabled)
- ✅ User can read/insert/update only own row (`auth.uid() = user_id`).
- ✅ Admin can read all.

### `public.user_carts` (RLS enabled)
- ✅ All operations gated on `auth.uid() = user_id`.
- ✅ Admin read-all.

### `public.user_roles` (RLS enabled)
- ✅ Users read own roles only.
- ✅ Admins read all.
- ⚠️ Confirm there is **no** INSERT/UPDATE/DELETE policy for non-admins — role escalation is the highest-impact bug class.

### `public.waitlist` (RLS enabled)
- ⚠️ `INSERT WITH CHECK (true)` — replaced by "Validated waitlist inserts" in a later migration. Confirm the older permissive policy was actually dropped (Postgres lets multiple policies coexist).
- ✅ Admin read/update.

### `public.contact_messages` (RLS enabled)
- ⚠️ `INSERT WITH CHECK (true)` — public form. Server-side rate limit + validation required (already handled by `submit-contact` edge function with `verify_jwt = false`).
- ✅ Admin read/update.

### `public.promo_codes` (RLS enabled)
- ⚠️ "Active promo codes are publicly readable" — confirm this only exposes `code`, `discount_type`, and `discount_value`, **not** `usage_limit`, `used_count`, or per-customer restrictions. If the SELECT policy returns the full row, a competitor can scrape your entire promotion strategy. Consider switching to an RPC (`validate_promo_code` already exists).
- ✅ Admin manage.

### `public.promo_code_usages` (RLS enabled)
- ✅ Admin read only.

### `public.stock_movements` (RLS enabled)
- ✅ Admin read/insert.

### `public.admin_mfa_codes`, `admin_mfa_rate_limit`, `admin_sessions`, `admin_trusted_devices`, `public_form_rate_limit`
- RLS enabled. Review confirms no client-facing policies — accessed via service-role / SECURITY DEFINER functions only.

### `public.customer_sessions` (RLS enabled)
- 🗑️ Table is no longer used after removing `customer-session-create` / `customer-session-destroy`. Consider dropping it in a future migration.

### Storage: `product-images` bucket
- ✅ Public SELECT (intentional).
- ✅ Admin INSERT/UPDATE/DELETE.

---

## Items requiring manual review

1. **`orders` / `order_items` "by email" policies** — verify they use `auth.jwt() ->> 'email'` not a client-supplied column.
2. **`promo_codes` public SELECT** — confirm exposed columns don't leak campaign internals.
3. **`app_settings` public SELECT** — confirm no sensitive values.
4. **`waitlist`** — confirm the original `WITH CHECK (true)` policy was dropped, not just superseded.
5. **`user_roles`** — confirm there is no write policy for ordinary users.
6. **`customer_sessions`** — table is now dead weight; safe to drop.
