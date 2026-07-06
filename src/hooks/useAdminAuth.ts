import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminSupabase } from "@/integrations/supabase/admin-client";

const CHECK_INTERVAL_MS = 60 * 1000;

/**
 * Validates that the current Supabase session belongs to an admin user.
 * On any failure, sign out and redirect to /admin-login.
 */
export const useAdminAuth = () => {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const forceLogout = async () => {
      await adminSupabase.auth.signOut();
      if (mounted) navigate("/admin-login");
    };

    const verify = async () => {
      const { data: { session } } = await adminSupabase.auth.getSession();
      if (!session) {
        await forceLogout();
        return;
      }

      try {
        const { data: isAdmin, error } = await adminSupabase.rpc("has_role", {
          _user_id: session.user.id,
          _role: "admin",
        });
        if (error || !isAdmin) {
          await forceLogout();
          return;
        }
      } catch {
        await forceLogout();
        return;
      }

      if (mounted) {
        setIsAdmin(true);
        setLoading(false);
      }
    };

    verify();
    const interval = setInterval(verify, CHECK_INTERVAL_MS);

    const { data: sub } = adminSupabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        if (mounted) navigate("/admin-login");
      }
    });

    return () => {
      mounted = false;
      clearInterval(interval);
      sub.subscription.unsubscribe();
    };
  }, [navigate]);

  return { isAdmin, loading };
};
