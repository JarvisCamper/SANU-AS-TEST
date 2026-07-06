const FALLBACK_SITE_ORIGIN = "https://sanu.no";

const normalizeOrigin = (value?: string) => {
  if (!value) return null;

  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
};

const isLocalOrigin = (hostname: string) =>
  hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";

export const getAuthRedirectUrl = (path = "/") => {
  const configuredOrigin =
    normalizeOrigin(import.meta.env.VITE_AUTH_REDIRECT_ORIGIN) ??
    normalizeOrigin(import.meta.env.VITE_PUBLIC_SITE_URL) ??
    normalizeOrigin(import.meta.env.VITE_SITE_URL);

  const runtimeOrigin =
    typeof window !== "undefined" && !isLocalOrigin(window.location.hostname)
      ? window.location.origin
      : FALLBACK_SITE_ORIGIN;

  return new URL(path, configuredOrigin ?? runtimeOrigin).toString();
};
