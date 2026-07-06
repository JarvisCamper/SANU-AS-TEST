-- Add signup discount code + email to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS signup_discount_code text;

UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE p.user_id = u.id
  AND (p.email IS NULL OR p.email = '');

ALTER TABLE public.promo_codes
  ADD COLUMN IF NOT EXISTS owner_email text;

CREATE OR REPLACE FUNCTION public.generate_signup_discount_code()
RETURNS text
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  candidate text;
  tries int := 0;
BEGIN
  LOOP
    tries := tries + 1;
    candidate := 'WELCOME-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.promo_codes WHERE code = candidate);
    IF tries > 20 THEN
      RAISE EXCEPTION 'Failed to generate unique signup promo code';
    END IF;
  END LOOP;
  RETURN candidate;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  code text;
  normalized_email text;
BEGIN
  normalized_email := NULLIF(lower(trim(NEW.email)), '');
  IF normalized_email IS NOT NULL THEN
    code := public.generate_signup_discount_code();
  ELSE
    code := NULL;
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')
    ON CONFLICT DO NOTHING;

  INSERT INTO public.profiles (user_id, full_name, phone, email, signup_discount_code)
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'phone', ''),
      normalized_email,
      code
    )
    ON CONFLICT (user_id) DO UPDATE
    SET email = EXCLUDED.email,
        signup_discount_code = COALESCE(public.profiles.signup_discount_code, EXCLUDED.signup_discount_code);

  IF code IS NOT NULL THEN
    INSERT INTO public.promo_codes (
      code, discount_type, discount_value, active, usage_limit, used_count, owner_email
    )
    VALUES (code, 'percent', 10, true, 1, 0, normalized_email)
    ON CONFLICT (code) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_promo_code(
  _code text, _subtotal integer, _email text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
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

  IF promo.owner_email IS NOT NULL THEN
    normalized_email := NULLIF(lower(trim(_email)), '');
    IF normalized_email IS NULL OR normalized_email <> lower(promo.owner_email) THEN
      RETURN jsonb_build_object('valid', false, 'reason', 'not_owner');
    END IF;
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
    RETURN jsonb_build_object('valid', false, 'reason', 'min_order', 'min_order_amount', promo.min_order_amount);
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

-- Backfill: create welcome codes for existing users that don't have one
DO $$
DECLARE
  rec record;
  new_code text;
BEGIN
  FOR rec IN
    SELECT p.user_id, p.email
    FROM public.profiles p
    WHERE p.signup_discount_code IS NULL
      AND p.email IS NOT NULL
      AND length(trim(p.email)) > 0
  LOOP
    new_code := public.generate_signup_discount_code();
    INSERT INTO public.promo_codes (
      code, discount_type, discount_value, active, usage_limit, used_count, owner_email
    )
    VALUES (new_code, 'percent', 10, true, 1, 0, lower(trim(rec.email)))
    ON CONFLICT (code) DO NOTHING;
    UPDATE public.profiles SET signup_discount_code = new_code WHERE user_id = rec.user_id;
  END LOOP;
END $$;