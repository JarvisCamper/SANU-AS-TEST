DROP FUNCTION IF EXISTS public.revoke_other_trusted_devices(text);
DROP FUNCTION IF EXISTS public.revoke_trusted_device(uuid);
DROP FUNCTION IF EXISTS public.list_my_trusted_devices();

DROP TABLE IF EXISTS public.admin_trusted_devices;
DROP TABLE IF EXISTS public.admin_sessions;
DROP TABLE IF EXISTS public.admin_mfa_rate_limit;
DROP TABLE IF EXISTS public.admin_mfa_codes;
