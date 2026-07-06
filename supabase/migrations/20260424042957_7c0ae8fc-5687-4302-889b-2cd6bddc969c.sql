-- ============================================================
-- Promo code system hardening
-- ============================================================

-- 1) Add missing columns (idempotent)
ALTER TABLE public.promo_codes
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS usage_limit integer,
  ADD COLUMN IF NOT EXISTS used_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS min_order_amount integer;

-- 2) Tighten constraints (drop-then-add for idempotency)
ALTER TABLE public.promo_codes
  DROP CONSTRAINT IF EXISTS promo_codes_percent_max_check,
  DROP CONSTRAINT IF EXISTS promo_codes_used_count_nonneg_check,
  DROP CONSTRAINT IF EXISTS promo_codes_usage_limit_positive_check,
  DROP CONSTRAINT IF EXISTS promo_codes_min_order_amount_nonneg_check,
  DROP CONSTRAINT IF EXISTS promo_codes_used_le_limit_check;

ALTER TABLE public.promo_codes
  ADD CONSTRAINT promo_codes_percent_max_check
    CHECK (discount_type <> 'percent' OR (discount_value > 0 AND discount_value <= 100)),
  ADD CONSTRAINT promo_codes_used_count_nonneg_check
    CHECK (used_count >= 0),
  ADD CONSTRAINT promo_codes_usage_limit_positive_check
    CHECK (usage_limit IS NULL OR usage_limit > 0),
  ADD CONSTRAINT promo_codes_min_order_amount_nonneg_check
    CHECK (min_order_amount IS NULL OR min_order_amount >= 0);

-- 3) Remove public SELECT policy — validation must go through Edge Function
DROP POLICY IF EXISTS "Active promo codes are publicly readable" ON public.promo_codes;

-- 4) Atomic increment RPC — used by stripe-webhook on successful payment.
--    Returns true if incremented, false if cap reached / not found / inactive.
--    SECURITY DEFINER so it bypasses RLS but still safe (no user input beyond the code).
CREATE OR REPLACE FUNCTION public.increment_promo_used_count(_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_id uuid;
BEGIN
  UPDATE public.promo_codes
  SET used_count = used_count + 1,
      updated_at = now()
  WHERE code = upper(trim(_code))
    AND active = true
    AND (usage_limit IS NULL OR used_count < usage_limit)
  RETURNING id INTO updated_id;

  RETURN updated_id IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_promo_used_count(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_promo_used_count(text) TO service_role;

-- 5) Unified validation RPC — used by both validate-promo edge function and create-checkout.
--    Returns a normalized JSON payload describing validity + reason.
CREATE OR REPLACE FUNCTION public.validate_promo_code(
  _code text,
  _subtotal integer,
  _email text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  promo public.promo_codes%ROWTYPE;
  normalized_code text;
  normalized_email text;
  computed_discount integer;
  already_used boolean := false;
BEGIN
  IF _code IS NULL OR length(trim(_code)) = 0 THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'invalid');
  END IF;

  IF _subtotal IS NULL OR _subtotal < 0 THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'invalid');
  END IF;

  normalized_code := upper(trim(_code));

  SELECT * INTO promo FROM public.promo_codes WHERE code = normalized_code LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'invalid');
  END IF;

  IF NOT promo.active THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'inactive');
  END IF;

  IF promo.expires_at IS NOT NULL AND promo.expires_at < now() THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'expired');
  END IF;

  IF promo.usage_limit IS NOT NULL AND promo.used_count >= promo.usage_limit THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'limit_reached');
  END IF;

  IF promo.min_order_amount IS NOT NULL AND _subtotal < promo.min_order_amount THEN
    RETURN jsonb_build_object(
      'valid', false,
      'reason', 'min_order',
      'min_order_amount', promo.min_order_amount
    );
  END IF;

  IF _email IS NOT NULL AND length(trim(_email)) > 0 THEN
    normalized_email := lower(trim(_email));
    SELECT EXISTS (
      SELECT 1 FROM public.promo_code_usages
      WHERE promo_code_id = promo.id AND customer_email = normalized_email
    ) INTO already_used;
    IF already_used THEN
      RETURN jsonb_build_object('valid', false, 'reason', 'already_used');
    END IF;
  END IF;

  IF promo.discount_type = 'percent' THEN
    computed_discount := floor((_subtotal::numeric * promo.discount_value) / 100)::integer;
  ELSE
    computed_discount := least(promo.discount_value, _subtotal);
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'code', promo.code,
    'discount_type', promo.discount_type,
    'discount_value', promo.discount_value,
    'discount_amount', computed_discount,
    'min_order_amount', promo.min_order_amount,
    'expires_at', promo.expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.validate_promo_code(text, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_promo_code(text, integer, text) TO anon, authenticated, service_role;