import { supabase } from "@/integrations/supabase/client";

/**
 * Re-authenticates the current user by verifying their password.
 * Use immediately before sensitive operations (password change, email change,
 * account deletion) even when a valid session exists.
 *
 * Returns { ok: true } on success, or { ok: false, error } on failure.
 * Does NOT mutate session state on success — signInWithPassword refreshes
 * the existing session in place.
 */
export async function reauthenticate(
  password: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: sessionData } = await supabase.auth.getSession();
  const email = sessionData.session?.user?.email;
  if (!email) {
    return { ok: false, error: "No active session" };
  }
  if (!password) {
    return { ok: false, error: "Password required" };
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
