import { createContext, useEffect, useState, ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getAuthRedirectUrl } from "@/lib/authRedirect";

// TODO: Set JWT expiry to 1800 seconds (30 minutes) in the Supabase dashboard
// under Auth → Sessions. This cannot be configured from supabase/config.toml
// for hosted projects.

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    metadata?: { full_name?: string; phone?: string },
  ) => Promise<{ error: string | null; needsEmailConfirmation?: boolean }>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/** Custom event name used to notify other contexts (e.g. CartContext) that the
 * user has signed out and any per-user local state must be cleared. */
export const AUTH_SIGNOUT_EVENT = "sanu:auth-signout";

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
    });

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const signIn: AuthContextValue["signIn"] = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signUp: AuthContextValue["signUp"] = async (email, password, metadata) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: getAuthRedirectUrl("/email-verified"),
        data: metadata ?? {},
      },
    });
    if (error) return { error: error.message };

    // Supabase deliberately returns an obfuscated "user" with empty
    // `identities` when the email already exists (anti-enumeration).
    // Detect that case and surface a real error so we never silently
    // allow a duplicate-email signup.
    const identities = data?.user?.identities;
    if (data?.user && Array.isArray(identities) && identities.length === 0) {
      return { error: "User already registered" };
    }

    if (data.user?.id) {
      void supabase.functions
        .invoke("send-signup-discount", {
          body: { userId: data.user.id, email },
        })
        .then(({ error: emailError }) => {
          if (emailError) console.warn("Signup discount email failed:", emailError.message);
        })
        .catch((emailError) => console.warn("Signup discount email failed:", emailError));
    }

    return { error: null, needsEmailConfirmation: !data.session };
  };

  const signOut = async () => {
    // Clear any per-user local state BEFORE signing out so a fast account
    // switch can't leak the previous user's cart into the next user's row.
    try {
      localStorage.removeItem("sanu-cart");
    } catch {
      /* ignore */
    }
    try {
      window.dispatchEvent(new Event(AUTH_SIGNOUT_EVENT));
    } catch {
      /* ignore */
    }
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
