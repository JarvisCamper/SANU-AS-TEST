import type { TFunction } from "i18next";

/**
 * Map a Supabase auth error message to a friendly, localized string.
 * Falls back to the original message when no mapping exists.
 */
export function friendlyAuthError(raw: string | null | undefined, t: TFunction): string {
  if (!raw) return t("auth.errors.generic", "Noe gikk galt. Prøv igjen.");
  const msg = raw.toLowerCase();

  if (msg.includes("invalid login") || msg.includes("invalid credentials")) {
    return t("auth.errors.invalidCredentials", "Feil e-post eller passord.");
  }
  if (msg.includes("email not confirmed") || msg.includes("not confirmed")) {
    return t("auth.errors.emailNotConfirmed", "Bekreft e-posten din før du logger inn.");
  }
  if (msg.includes("user already registered") || msg.includes("already exists") || msg.includes("already registered")) {
    return t("auth.errors.userExists", "En konto med denne e-posten finnes allerede. Logg inn i stedet.");
  }
  if (msg.includes("rate limit") || msg.includes("too many")) {
    return t("auth.errors.rateLimit", "For mange forsøk. Vent litt og prøv igjen.");
  }
  if (msg.includes("password") && (msg.includes("short") || msg.includes("at least") || msg.includes("weak"))) {
    return t("auth.errors.weakPassword", "Passordet er for svakt. Bruk minst 6 tegn.");
  }
  if (msg.includes("pwned") || msg.includes("compromised") || msg.includes("breach")) {
    return t("auth.errors.pwnedPassword", "Dette passordet er funnet i en datalekkasje. Velg et annet.");
  }
  if (msg.includes("invalid email") || msg.includes("email address") && msg.includes("invalid")) {
    return t("auth.errors.invalidEmail", "Ugyldig e-postadresse.");
  }
  if (msg.includes("network") || msg.includes("fetch")) {
    return t("auth.errors.network", "Nettverksfeil. Sjekk forbindelsen og prøv igjen.");
  }
  return raw;
}
