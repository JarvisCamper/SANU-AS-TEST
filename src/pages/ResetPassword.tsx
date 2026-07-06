import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { adminSupabase } from "@/integrations/supabase/admin-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import SEO from "@/components/SEO";
import { friendlyAuthError } from "@/lib/authErrors";

const ResetPassword = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAdminReset = new URLSearchParams(window.location.search).get("next") === "admin";
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Supabase parses the recovery token from the URL hash and emits a PASSWORD_RECOVERY event.
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    // Also enable form if a session already exists (user clicked link, hash was consumed).
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error(t("auth.passwordTooShort", "Passordet må være minst 6 tegn"));
      return;
    }
    if (password !== confirm) {
      toast.error(t("auth.errors.passwordMismatch", "Passordene matcher ikke."));
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (error) {
      toast.error(friendlyAuthError(error.message, t));
      return;
    }
    toast.success(t("auth.passwordUpdated", "Passordet er oppdatert"));
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    const { data: hasAdminRole } = userId
      ? await supabase.rpc("has_role", { _user_id: userId, _role: "admin" })
      : { data: false };

    if (isAdminReset || hasAdminRole) {
      if (data.session) {
        await adminSupabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
      }
      navigate("/admin", { replace: true });
    } else {
      navigate("/konto", { replace: true });
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <SEO
        title={t("auth.resetPasswordTitle", "Nullstill passord | Sanu")}
        description={t("auth.resetPasswordSubtitle", "Velg et nytt passord for kontoen din.")}
        path="/reset-password"
        noindex
      />
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{t("auth.resetPasswordTitle", "Nullstill passord")}</CardTitle>
          <CardDescription>
            {t("auth.resetPasswordSubtitle", "Velg et nytt passord for kontoen din.")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!ready ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("auth.verifyingLink", "Verifiserer lenken …")}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="rp-password">{t("auth.newPassword", "Nytt passord")}</Label>
                <div className="relative">
                  <Input
                    id="rp-password"
                    type={show ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={6}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? t("auth.hidePassword") : t("auth.showPassword")}
                  >
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rp-confirm">{t("auth.confirmPassword", "Bekreft passord")}</Label>
                <Input
                  id="rp-confirm"
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  minLength={6}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t("auth.updatePassword", "Oppdater passord")}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ResetPassword;
