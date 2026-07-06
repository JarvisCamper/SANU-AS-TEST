# Security Policy

## Architecture

Sanu is a **Vite + React single-page application** backed by **Supabase** (Postgres + Auth + Edge Functions). There is no Node/Express/SSR layer and we deliberately keep it that way.

## Why we don't use httpOnly cookie auth

Per [Supabase's own documentation](https://supabase.com/docs/guides/auth/server-side/creating-a-client), httpOnly cookie–based auth requires a server that can set and read cookies on behalf of the user (Next.js, Remix, SvelteKit, etc.). A pure SPA cannot:

- The browser SPA cannot set httpOnly cookies — only the server can.
- Without SSR, every Supabase call goes browser → Supabase directly. The cookie is never used as a credential; the JWT in JS memory is.
- Custom edge functions that issue an httpOnly cookie alongside the localStorage JWT add **no security**: the JWT is still the credential the client sends to Supabase for every RLS-authorized query, and XSS that can read localStorage can also read it from JS memory after refresh.

We therefore use **Supabase's default localStorage token storage** and accept the trade-off honestly.

## Threat model

XSS is our **primary threat**. If an attacker runs JavaScript in our origin they get the user's session — there is no token-storage trick that prevents this in a SPA.

### Defenses in place

1. **Strict Content Security Policy** (`public/_headers` and `<meta>` in `index.html`)
   - `script-src 'self' https://js.stripe.com` — no `'unsafe-inline'`, no `'unsafe-eval'`
   - `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`
   - Plus `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`
2. **No `dangerouslySetInnerHTML`** without DOMPurify-style sanitization. New uses must be reviewed.
3. **No `eval` / `new Function`**. Lint rules and CSP both block this.
4. **Dependency hygiene** — `bun audit` / `npm audit` runs in CI; high/critical advisories block merges.
5. **Supabase Auth** has [HIBP leaked-password protection enabled](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Sensitive operations require re-authentication

Password change, email change, and account deletion **must** call `reauthenticate(password)` from `src/lib/reauth.ts` (or use `<ReauthDialog />`) immediately before the destructive action — even with a valid session. This limits the blast radius of a stolen session token: an attacker who hijacks a session still cannot change credentials without the password.

## Session lifetime

- **Access JWT expiry: 30 minutes** (1800 seconds). Set in the Supabase dashboard under **Auth → Sessions** (cannot be configured from `supabase/config.toml` for hosted projects).
- **Refresh tokens** rotate on use and handle UX continuity.
- **Sign-out** revokes the local session via `supabase.auth.signOut()`.

## Row-Level Security

Every public schema table has RLS enabled. Policies are written **assuming a hostile authenticated client** — the JWT identifies who the user is, never what they may access. See `RLS_AUDIT.md` for the full table-by-table breakdown.

Edge Functions that accept untrusted input (`create-checkout`, `create-vipps-checkout`, `submit-contact`, `join-waitlist`, `validate-promo`) re-validate prices, stock, and rate limits server-side; they never trust client-supplied totals.

## Reporting a vulnerability

Email security@sanu.no with a description and reproduction steps. Please do not file public issues for security reports.
