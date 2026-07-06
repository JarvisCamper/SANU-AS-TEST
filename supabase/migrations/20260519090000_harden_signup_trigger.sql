-- Keep signup reliable even if the welcome discount side-effect fails.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS signup_discount_code text;

ALTER TABLE public.promo_codes
  ADD COLUMN IF NOT EXISTS owner_email text;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  generated_code text;
  normalized_email text;
BEGIN
  normalized_email := NULLIF(lower(trim(NEW.email)), '');

  BEGIN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')
      ON CONFLICT DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'handle_new_user user_roles insert failed for %: %', NEW.id, SQLERRM;
  END;

  IF normalized_email IS NOT NULL THEN
    BEGIN
      generated_code := public.generate_signup_discount_code();

      INSERT INTO public.promo_codes (
        code,
        discount_type,
        discount_value,
        active,
        usage_limit,
        used_count,
        owner_email
      )
      VALUES (
        generated_code,
        'percent',
        10,
        true,
        1,
        0,
        normalized_email
      )
      ON CONFLICT (code) DO NOTHING;
    EXCEPTION WHEN OTHERS THEN
      generated_code := NULL;
      RAISE WARNING 'handle_new_user signup discount creation failed for %: %', NEW.id, SQLERRM;
    END;
  END IF;

  INSERT INTO public.profiles (user_id, full_name, phone, email, signup_discount_code)
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'phone', ''),
      normalized_email,
      generated_code
    )
    ON CONFLICT (user_id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name),
        phone = COALESCE(NULLIF(EXCLUDED.phone, ''), public.profiles.phone),
        signup_discount_code = COALESCE(public.profiles.signup_discount_code, EXCLUDED.signup_discount_code);

  RETURN NEW;
END;
$$;
