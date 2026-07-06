import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminSupabase } from "@/integrations/supabase/admin-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import SEO from "@/components/SEO";

const AdminLogin = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleForgotPassword = async () => {
    if (!email) {
      toast.error(t("auth.errors.emailRequired", "Skriv inn e-postadressen din."));
      return;
    }
    setResetting(true);
    try {
      const resetUrl = new URL("/reset-password", window.location.origin);
      resetUrl.searchParams.set("next", "admin");
      const { data, error } = await adminSupabase.functions.invoke("send-password-reset", {
        body: { email, redirectTo: resetUrl.toString() },
      });
      if (error || data?.error) throw new Error(error?.message ?? data?.error);
      toast.success(t("auth.resetEmailSent", "Hvis kontoen finnes, har vi sendt en e-post med instruksjoner."));
    } catch {
      toast.error(t("adminAuth.loginFailed", "Innlogging feilet"));
    } finally {
      setResetting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data, error } = await adminSupabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      const userId = data.user?.id;
      if (!userId) throw new Error("login_failed");

      const { data: isAdmin, error: roleError } = await adminSupabase.rpc("has_role", {
        _user_id: userId,
        _role: "admin",
      });
      if (roleError || !isAdmin) {
        await adminSupabase.auth.signOut();
        throw new Error("forbidden");
      }

      navigate("/admin");
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || "";
      if (msg === "forbidden") toast.error(t("adminAuth.notAdmin"));
      else toast.error(t("adminAuth.loginFailed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <SEO
        title={t("adminAuth.seoTitle", "Administrator innlogging | Sanu")}
        description={t("adminAuth.seoDescription", "Innlogging for Sanu-administratorer.")}
        path="/admin-login"
        noindex
      />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-center text-xl">{t("adminAuth.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">{t("adminAuth.email")}</Label>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">{t("adminAuth.password")}</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {t("adminAuth.login")}
            </Button>
            <div className="text-center">
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={resetting}
                className="text-xs font-medium text-primary hover:underline disabled:opacity-60"
              >
                {resetting ? t("adminAuth.sending", "Sender...") : t("auth.forgotPassword", "Glemt passord?")}
              </button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminLogin;
