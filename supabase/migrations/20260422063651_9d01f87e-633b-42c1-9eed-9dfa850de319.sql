-- 1. admin_mfa_codes
CREATE TABLE public.admin_mfa_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  consumed_at timestamptz,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_admin_mfa_codes_user_expires ON public.admin_mfa_codes(user_id, expires_at);
ALTER TABLE public.admin_mfa_codes ENABLE ROW LEVEL SECURITY;
-- No policies: deny all for clients; service role bypasses RLS.

-- 2. admin_mfa_rate_limit
CREATE TABLE public.admin_mfa_rate_limit (
  user_id uuid PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  send_count int NOT NULL DEFAULT 0
);
ALTER TABLE public.admin_mfa_rate_limit ENABLE ROW LEVEL SECURITY;

-- 3. admin_sessions
CREATE TABLE public.admin_sessions (
  session_token text PRIMARY KEY,
  user_id uuid NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_admin_sessions_user ON public.admin_sessions(user_id);
ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;

-- 4. admin_trusted_devices
CREATE TABLE public.admin_trusted_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  device_token_hash text NOT NULL UNIQUE,
  user_agent text,
  ip_hash text,
  expires_at timestamptz NOT NULL,
  last_used_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_admin_trusted_devices_user_expires ON public.admin_trusted_devices(user_id, expires_at);
ALTER TABLE public.admin_trusted_devices ENABLE ROW LEVEL SECURITY;

-- RPC: list current admin's trusted devices
CREATE OR REPLACE FUNCTION public.list_my_trusted_devices()
RETURNS TABLE (
  id uuid,
  user_agent text,
  expires_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN QUERY
    SELECT d.id, d.user_agent, d.expires_at, d.last_used_at, d.created_at
    FROM public.admin_trusted_devices d
    WHERE d.user_id = auth.uid()
      AND d.expires_at > now()
    ORDER BY d.last_used_at DESC;
END;
$$;

-- RPC: revoke a specific trusted device (own only)
CREATE OR REPLACE FUNCTION public.revoke_trusted_device(_device_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count int;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  DELETE FROM public.admin_trusted_devices
  WHERE id = _device_id AND user_id = auth.uid();
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count > 0;
END;
$$;

-- RPC: revoke all OTHER trusted devices except the current one (by token hash)
CREATE OR REPLACE FUNCTION public.revoke_other_trusted_devices(_current_device_token_hash text)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count int;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  DELETE FROM public.admin_trusted_devices
  WHERE user_id = auth.uid()
    AND (device_token_hash IS DISTINCT FROM _current_device_token_hash);
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;