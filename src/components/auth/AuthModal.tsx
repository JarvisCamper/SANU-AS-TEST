import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { friendlyAuthError } from "@/lib/authErrors";
import { getAuthRedirectUrl } from "@/lib/authRedirect";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** When provided, shows a "Continue as guest" button. */
  onGuestContinue?: () => void;
  /** Called after a successful sign-in or sign-up. */
  onAuthenticated?: () => void;
  /** Which tab to show first when the modal opens. */
  initialTab?: "signin" | "signup";
}

const AuthModal = ({ open, onOpenChange, onGuestContinue, onAuthenticated, initialTab }: Props) => {
  const { t } = useTranslation();
  const { signIn, signUp } = useAuth();
  const defaultTab = initialTab ?? "signin";
  const [tab, setTab] = useState<"signin" | "signup">(defaultTab);
  const [mode, setMode] = useState<"auth" | "forgot">("auth");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [showSignUpConfirm, setShowSignUpConfirm] = useState(false);

  useEffect(() => {
    if (open) setTab(defaultTab);
  }, [open, defaultTab]);

  const reset = () => {
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setFullName("");
    setAcceptedTerms(false);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await signIn(email, password);
    setSubmitting(false);
    if (error) {
      toast.error(friendlyAuthError(error, t));
      return;
    }
    toast.success(t("auth.signedIn", "Innlogget"));
    reset();
    onAuthenticated?.();
    onOpenChange(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error(t("auth.passwordTooShort", "Passordet må være minst 6 tegn"));
      return;
    }
    if (password !== confirmPassword) {
      toast.error(t("auth.errors.passwordMismatch", "Passordene matcher ikke."));
      return;
    }
    if (!acceptedTerms) {
      toast.error(t("auth.errors.termsRequired", "Du må godta vilkårene for å fortsette."));
      return;
    }
    setSubmitting(true);
    const { error, needsEmailConfirmation } = await signUp(email, password, { full_name: fullName });
    setSubmitting(false);
    if (error) {
      toast.error(friendlyAuthError(error, t));
      return;
    }
    toast.success(
      needsEmailConfirmation
        ? t("auth.confirmEmailToFinish", "Konto opprettet. Sjekk e-posten din for å fullføre registreringen.")
        : t("auth.signedUp", "Konto opprettet"),
    );
    reset();
    if (!needsEmailConfirmation) onAuthenticated?.();
    onOpenChange(false);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast.error(t("auth.errors.emailRequired", "Skriv inn e-postadressen din."));
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase.functions.invoke("send-password-reset", {
      body: {
        email,
        redirectTo: getAuthRedirectUrl("/reset-password"),
      },
    });
    setSubmitting(false);
    if (error || data?.error) {
      toast.error(friendlyAuthError(error?.message ?? data?.error, t));
      return;
    }
    toast.success(t("auth.resetEmailSent", "Hvis kontoen finnes, har vi sendt en e-post med instruksjoner."));
    setMode("auth");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("auth.title", "Logg inn eller opprett konto")}</DialogTitle>
          <DialogDescription>
            {t(
              "auth.subtitle",
              "Spar leveringsdetaljene dine og se kjøpshistorikk. Helt valgfritt.",
            )}
          </DialogDescription>
        </DialogHeader>

        {mode === "forgot" ? (
          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={() => setMode("auth")}
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("auth.backToSignIn", "Tilbake til innlogging")}
            </button>
            <p className="text-sm text-muted-foreground">
              {t("auth.forgotPasswordHelp", "Skriv inn e-postadressen din, så sender vi deg en lenke for å nullstille passordet.")}
            </p>
            <form onSubmit={handleForgotPassword} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="auth-forgot-email">{t("auth.email", "E-post")}</Label>
                <Input
                  id="auth-forgot-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t("auth.sendResetLink", "Send nullstillingslenke")}
              </Button>
            </form>
          </div>
        ) : (
        <Tabs value={tab} onValueChange={(v) => setTab(v as "signin" | "signup")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">{t("auth.signIn", "Logg inn")}</TabsTrigger>
            <TabsTrigger value="signup">{t("auth.signUp", "Opprett konto")}</TabsTrigger>
          </TabsList>

          <TabsContent value="signin">
            <form onSubmit={handleSignIn} className="space-y-3 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="auth-signin-email">{t("auth.email", "E-post")}</Label>
                <Input
                  id="auth-signin-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="auth-signin-password">{t("auth.password", "Passord")}</Label>
                <div className="relative">
                  <Input
                    id="auth-signin-password"
                    type={showSignInPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                    required
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                    onClick={() => setShowSignInPassword((s) => !s)}
                    aria-label={
                      showSignInPassword
                        ? t("auth.hidePassword", "Skjul passord")
                        : t("auth.showPassword", "Vis passord")
                    }
                  >
                    {showSignInPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setMode("forgot")}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  {t("auth.forgotPassword", "Glemt passord?")}
                </button>
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t("auth.signIn", "Logg inn")}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="signup">
            <form onSubmit={handleSignUp} className="space-y-3 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="auth-signup-name">{t("auth.fullName", "Navn")}</Label>
                <Input
                  id="auth-signup-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="auth-signup-email">{t("auth.email", "E-post")}</Label>
                <Input
                  id="auth-signup-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="auth-signup-password">{t("auth.password", "Passord")}</Label>
                <div className="relative">
                  <Input
                    id="auth-signup-password"
                    type={showSignUpPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                    onClick={() => setShowSignUpPassword((s) => !s)}
                    aria-label={
                      showSignUpPassword
                        ? t("auth.hidePassword", "Skjul passord")
                        : t("auth.showPassword", "Vis passord")
                    }
                  >
                    {showSignUpPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="auth-signup-confirm">{t("auth.confirmPassword", "Bekreft passord")}</Label>
                <div className="relative">
                  <Input
                    id="auth-signup-confirm"
                    type={showSignUpConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pr-10"
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                    onClick={() => setShowSignUpConfirm((s) => !s)}
                    aria-label={
                      showSignUpConfirm
                        ? t("auth.hidePassword", "Skjul passord")
                        : t("auth.showPassword", "Vis passord")
                    }
                  >
                    {showSignUpConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Checkbox
                  id="auth-signup-terms"
                  checked={acceptedTerms}
                  onCheckedChange={(v) => setAcceptedTerms(v === true)}
                  className="mt-0.5"
                />
                <Label htmlFor="auth-signup-terms" className="text-xs leading-snug text-muted-foreground font-normal cursor-pointer">
                  {t("auth.termsLabel", "Ved å registrere deg godtar du våre vilkår og betingelser.")}
                </Label>
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t("auth.signUp", "Opprett konto")}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
        )}

        {onGuestContinue && (
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => {
              onGuestContinue();
              onOpenChange(false);
            }}
          >
            {t("auth.continueAsGuest", "Fortsett som gjest")}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AuthModal;
