# Sanu Norway Friends Codebase Notes

KEY: DOC-INDEX
Last scanned: 2026-06-03
Purpose: persistent, grep-friendly map of the project for future Codex passes.

Use these commands to jump:

```powershell
rg "KEY:" docs/CODEBASE_NOTES.md
rg "KEY: PRODUCTS" docs/CODEBASE_NOTES.md
rg "KEY: CHECKOUT" docs/CODEBASE_NOTES.md
rg "KEY: SUPABASE" docs/CODEBASE_NOTES.md
rg "KEY: EDGE-FUNCTIONS" docs/CODEBASE_NOTES.md
rg "KEY: ADMIN" docs/CODEBASE_NOTES.md
rg "KEY: DESIGN" docs/DESIGN_ESSENCE.md
```

Fast source scans:

```powershell
rg -n "supabase\.(from|functions\.invoke|auth)|adminSupabase" src supabase/functions --glob "!src/integrations/supabase/types.ts"
rg -n "URL_ROUTES|ROUTES|PATH_TO_SECTION|SECTION_TO_PATH" src
rg -n "useProducts|groupProducts|groupByCollection" src
rg -n "create table|alter table|create policy|create trigger|create index" supabase/migrations -i
rg -n "serve\(|Deno\.serve|Deno\.env|getCorsHeaders|corsFor" supabase/functions
```

KEY: PROJECT-SUMMARY
This is a Vite + React + TypeScript storefront for Sanu Norway. It sells handmade stuffed animals, supports Norwegian and English, uses Supabase for auth/data/edge functions, and has a substantial admin dashboard for orders, products, inventory, waitlist, customers, promo codes, storefront settings, newsletter, and contact messages.

Main stack:

- Vite 5, React 18, TypeScript, SWC React plugin.
- Tailwind CSS + shadcn/Radix UI components in `src/components/ui`.
- React Router v6 for SPA routes.
- TanStack React Query for client data reads.
- Supabase JS client for database, auth, RPC, and edge functions.
- Supabase Edge Functions under `supabase/functions`.
- i18next with `no` fallback and explicit localStorage language selection.
- Vitest/jsdom setup exists, with a tiny example test only.

KEY: REPO-ROOT
Important root files:

- `package.json`: npm scripts and dependencies.
- `vite.config.ts`: app server defaults to host `::`, port `8081`, alias `@` to `src`.
- `vitest.config.ts`: jsdom tests, setup at `src/test/setup.ts`, alias `@`.
- `tailwind.config.ts`: shadcn theme tokens and `container` config.
- `src/index.css`: global CSS variables, plaid backgrounds, scrollbar utilities.
- `components.json`: shadcn config.
- `public/_headers`: security headers/CSP for hosted SPA.
- `supabase/config.toml`: Supabase project id and edge function JWT settings.
- `README.md`: currently empty.
- `RLS_AUDIT.md`, `SECURITY.md`: security notes.
- `dist/`: generated build output appears in the pasted project tree but is not listed by `rg --files`, likely ignored.

KEY: COMMANDS
Useful project commands from `package.json`:

- `npm run dev`: Vite dev server.
- `npm run build`: production build.
- `npm run build:dev`: development-mode Vite build.
- `npm run lint`: ESLint.
- `npm run test`: Vitest run.
- `npm run preview`: Vite preview.
- `npm run functions:serve`: all Supabase functions with `.env`.
- `npm run functions:serve:vipps`: only `create-vipps-checkout`.

KEY: APP-ENTRY
App entry path:

- `src/main.tsx` initializes AOS, imports `src/index.css` and `src/i18n`, then renders `App` inside `HelmetProvider`.
- `src/App.tsx` creates one React Query client and wraps the app with `TooltipProvider`, toasters, `BrowserRouter`, `AuthProvider`, `CartProvider`, and `SectionProvider`.
- Route rendering uses `AppRoutes`; product details can be opened as a route modal with `location.state.background`.

KEY: ROUTES
Route source of truth:

- `src/App.tsx`: `URL_ROUTES` and `routeConfig`.
- `src/lib/urls.ts`: `ROUTES`, `FOOTER_ROUTES`, `PATH_TO_SECTION`, `SECTION_TO_PATH`, slug helpers.

Routes:

- `/`: home/index storefront.
- `/baby-produkter`: index route scrolled to baby products.
- `/historien`: index route currently mapped in `PATH_TO_SECTION` to `historien`.
- `/checkout`: checkout page.
- `/order-success`: payment verification and thanks page.
- `/admin-login`: admin login.
- `/admin`: admin dashboard.
- `/kontakt`: contact page.
- `/konto`: customer account.
- `/packing-slip/:orderId`: admin packing slip.
- `/produkt/:slug`: product page/modal.
- `/produkter`: all products page.
- `/om-oss/:slug`: about content page.
- `/retningslinjer/:slug`: policy content page.
- `/reset-password`: password reset.
- `/email-verified`: email verification landing.
- `*`: not found.

KEY: I18N
i18n lives in:

- `src/i18n/index.ts`
- `src/i18n/locales/no.json`
- `src/i18n/locales/en.json`

Rules:

- Supported languages are `no` and `en`.
- Fallback is `no`.
- Detection only uses localStorage key `sanu_lang`; no browser-language auto detection.
- Product DB fields are localized via `src/lib/productI18n.ts`.
- Many components call `t("...")`; when adding copy, update both JSON locale files.

KEY: DESIGN-SYSTEM
UI conventions:

- `src/components/ui/*`: shadcn/Radix primitives.
- `src/index.css`: warm eggshell/teal/coral variables, plaid backgrounds.
- `tailwind.config.ts`: `container` padding and breakpoints, `fontFamily.nunito`.
- `src/components/ui/OptimizedImage.tsx`: image utility component.
- Lucide icons are used across the app.
- See `docs/DESIGN_ESSENCE.md` for the full Sanu design guide and grep anchors.

KEY: PUBLIC-ASSETS
Static assets:

- `public/images/products/*`: product images in png/webp/jpeg variants.
- `public/images/factoryImages/*` and `public/images/factory/*`: workshop/craft imagery.
- `public/images/models/*`: model photos.
- `public/images/nikita-shija-photos/*`: founder photos.
- `src/assets/*`: story/founder imagery imported by React components.
- `scripts/convert-images*.mjs`: image conversion scripts.

KEY: SUPABASE-CLIENTS
Supabase clients:

- `src/integrations/supabase/client.ts`: normal storefront client. Auth storage is `localStorage`.
- `src/integrations/supabase/admin-client.ts`: admin client. Auth storage is `sessionStorage` with storage key `sanu-admin-auth`, falling back to in-memory storage.
- `src/integrations/supabase/types.ts`: generated database types. Do not hand-edit.

Environment vars expected by frontend:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

KEY: SUPABASE-SCHEMA
Tables in generated Supabase types:

- `admin_hidden_guest_customers`
- `app_config`
- `app_settings`
- `checkout_intents`
- `collections`
- `contact_messages`
- `email_send_log`
- `email_send_state`
- `email_unsubscribe_tokens`
- `newsletter_subscribers`
- `order_items`
- `orders`
- `products`
- `profiles`
- `promo_code_usages`
- `promo_codes`
- `public_form_rate_limit`
- `stock_movements`
- `suppressed_emails`
- `user_carts`
- `user_roles`
- `waitlist`

RPC/functions in generated types:

- `delete_email`
- `enqueue_email`
- `generate_signup_discount_code`
- `has_role`
- `increment_promo_used_count`
- `list_my_trusted_devices`
- `move_to_dlq`
- `read_email_batch`
- `refresh_monthly_bestsellers`
- `revoke_other_trusted_devices`
- `revoke_trusted_device`
- `slugify`
- `validate_promo_code`

KEY: MIGRATIONS
Migrations live in `supabase/migrations`.

Major schema evolution:

- `20260302110257_*`: initial `user_roles`, `products`, `orders`, `order_items`, RLS and profile trigger.
- `20260302113742_*`: `orders.stripe_session_id`.
- `20260302151611_*`, `20260302160711_*`, later replacements: stock decrement/restore triggers.
- `20260303142841_*`: `waitlist`.
- `20260303160940_*`: `products.product_family`.
- `20260304165818_*`: `stock_movements`, inventory tracking.
- `20260331074233_*`: `contact_messages`.
- `20260417073535_*`: `promo_codes` and order promo fields.
- `20260419102514_*`: product slugs and slug trigger.
- `20260419103744_*`: `app_config` and waitlist restock notification trigger.
- `20260419112001_*`: `promo_code_usages`.
- `20260424041539_*`: public form hardening and `public_form_rate_limit`.
- `20260504095653_*`, `20260504120000_*`: `app_settings`.
- `20260505090000_*`, `20260512070829_*`: Vipps payment fields and indexes on orders.
- `20260512092735_*`: `collections`, collection FK-ish constraints, protected system collections.
- `20260514070640_*`: `profiles`, `user_carts`, user order policies.
- `20260514070715_*`: users can read orders/items by email.
- `20260518022519_*`: `checkout_intents` for deferred Stripe fulfillment.
- `20260518093000_*`, `20260519090000_*`: signup discount profile/promo hardening.
- `20260519100000_*`, `20260530012035_*`, `20260530090000_*`: hidden guest customers.
- `20260529090000_*`: UUID order number.
- `20260529092316_email_infra.sql`: email queue/log/state/suppression/unsubscribe infrastructure.
- `20260601000000_remove_admin_mfa_flow.sql`: admin MFA flow removed.

KEY: PRODUCTS
Product data path:

- `src/hooks/useProducts.ts`: React Query hook against `products`, filters by optional category, only published products, orders bestsellers first. Also exports `groupProducts` and `groupByCollection`.
- `src/hooks/useCollections.ts`: React Query hook against `collections`, ordered by `sort_order`.
- `src/lib/types.ts`: `Product = Tables<"products">`.
- `src/lib/interface.ts`: product grouping and component prop interfaces.
- `src/lib/productI18n.ts`: localizes `name`, `tagline`, descriptions, dimensions, care instructions.
- `src/lib/colors.ts`: color name/slug/hex helpers used by product UI and URL normalization.

Product grouping:

- Variants are grouped by `product_family`; fallback key is `id`.
- Collections are grouped by `collection` slug, with labels/icons/sort order from `collections`.
- Bestseller groups sort ahead of non-bestseller groups.

KEY: STOREFRONT
Home storefront:

- `src/pages/Index.tsx`: primary customer page.
- Uses `useProducts()` once, then derives baby/dog arrays in memory.
- Uses `useCollections()` and `groupByCollection(groupProducts(...))`.
- Renders `Header`, `WelcomeBanner`, `HeroCarousel`, desktop `Hero`, `SectionSeparator`, two `ProductGrid`s, `Footer`, `CookieConsent`, `NewsletterPopup`, and `CartDrawer`.
- Uses route state `{ scrollTo }` and `PATH_TO_SECTION` to scroll to product sections.
- Product detail clicks navigate to `ROUTES.product(slug)` with `state: { background: location }`, enabling modal-style route rendering.

All-products page:

- `src/pages/ProductsPage.tsx`: flat product list with `ProductList`, product modal state, SEO `CollectionPage` JSON-LD.

Product detail route:

- `src/pages/ProductPage.tsx`: finds product by slug or id from `useProducts()`, canonicalizes slug via `normalizeProductSlug`, renders `ProductModalV2`.
- If opened from the home route with `background`, close navigates back. Otherwise close returns home.

Product components:

- `src/components/ProductGrid.tsx`: collection sections and preview cards. Also listens for document event `openSeeAll`.
- `src/components/ProductGroupCard.tsx`: grouped variant product card.
- `src/components/ProductList.tsx`: flat list for `/produkter`.
- `src/components/ProductModalV2.tsx`: product detail modal, variant selection, copy link, add-to-cart, waitlist insert for out-of-stock items.
- `src/components/ProductSkeleton.tsx`: loading state.

KEY: CART
Cart state:

- `src/contexts/CartContext.tsx`: source of truth for cart items in React.
- Persists to localStorage key `sanu-cart`.
- Guards against adding more than current product stock.
- Opens `AddedToCartModal` after successful add.
- Clears local state when `AUTH_SIGNOUT_EVENT` fires.
- Exposes `items`, `addToCart`, `removeFromCart`, `updateQuantity`, `clearCart`, `totalItems`, `totalPrice`, and `isHydrated`.

Logged-in cart sync:

- `src/hooks/useCartSync.ts`: two-way sync between local cart and `user_carts`.
- On login, merges remote and local quantities by max quantity per product.
- Fetches product rows by merged ids before setting cart.
- Pushes cart changes to `user_carts` with a 600 ms debounce.
- Uses run ids and refs to avoid stale async hydration after account switches.

Cart UI:

- `src/components/CartDrawer.tsx`
- `src/components/AddedToCartModal.tsx`

KEY: AUTH
Customer auth:

- `src/contexts/AuthContext.tsx`: customer session state and auth methods.
- `src/hooks/useAuth.ts`: context consumer.
- `src/components/auth/AuthModal.tsx`: sign in, sign up, forgot password, guest checkout.
- `src/components/auth/UserMenu.tsx`: account dropdown.
- `src/components/auth/ReauthDialog.tsx`: reauthentication UI.
- `src/lib/authRedirect.ts`, `src/lib/authErrors.ts`, `src/lib/reauth.ts`: auth helpers.
- Signup sends user metadata and invokes `send-signup-discount` asynchronously.
- Signout removes `sanu-cart`, dispatches `sanu:auth-signout`, then calls Supabase signOut.

Password reset:

- `src/pages/ResetPassword.tsx`: updates password; if query `next=admin`, mirrors session into `adminSupabase` then navigates admin.
- `src/pages/EmailVerified.tsx`: verification landing page.

KEY: ADMIN
Admin auth:

- `src/pages/AdminLogin.tsx`: admin sign in with `adminSupabase`.
- `src/hooks/useAdminAuth.ts`: verifies current session via RPC `has_role(_user_id, _role: "admin")` every 60 seconds. On failure, signs out and redirects to `/admin-login`.
- Admin auth is isolated in `sessionStorage` via `admin-client.ts`.

Admin dashboard:

- `src/pages/Admin.tsx`: tabbed admin shell.
- Orders tab reads `orders` with nested `order_items` and `products(name, color)`.
- Order statuses shown/managed include `paid`, `shipped`, `refunded`; archived orders are separated.
- Shipping status triggers `send-shipped-notification`.
- Vipps refund triggers `refund-vipps-payment`.
- Packing slip opens `/packing-slip/:orderId` in a new tab and copies sessionStorage into the new tab.

Admin tab components:

- `src/components/admin/AdminProductManager.tsx`: product CRUD, stock movement logging.
- `src/components/admin/AdminCollections.tsx`: collection CRUD.
- `src/components/admin/AdminStorefrontSettings.tsx`: app settings/banner/featured product.
- `src/components/admin/AdminInventory.tsx`: inventory surface.
- `src/components/admin/AdminWaitlist.tsx`: waitlist management and notification.
- `src/components/admin/AdminContactMessages.tsx`: contact messages and replies.
- `src/components/admin/AdminNewsletter.tsx`: newsletter subscribers.
- `src/components/admin/AdminPromoCodes.tsx`: promo code management.
- `src/components/admin/AdminCustomers.tsx`: profiles/carts/orders/hidden guest customers/delete account.
- `src/components/admin/ManualOrderForm.tsx`: manual paid order creation.
- `src/components/admin/StockMovementLog.tsx`: inventory movement history.

KEY: CHECKOUT
Checkout path:

- `src/pages/Checkout.tsx`: validates email/address with Zod, handles delivery/pickup, gift fee, shipping fee, promo code, and checkout function call.
- Constants: gift fee 20 NOK, shipping fee 69 NOK, free shipping threshold 3 items.
- Logged-in users get profile prefill from `profiles`.
- Signup promo can auto-apply from `profiles.signup_discount_code` via `validate-promo`.
- Submit payload includes items, customer, delivery method, gift fields, promo code, shipping, and optional billing.
- Current submit invokes `create-vipps-checkout` and redirects to returned `data.url`.
- Comments say Vipps temporarily disabled and Stripe is only payment method, but code and labels still call `create-vipps-checkout` and `checkout.payWithVipps`. Treat this as a likely stale comment or naming mismatch to verify before checkout changes.

Checkout components:

- `src/components/checkout/AddressFields.tsx`
- `src/components/checkout/DeliveryMethodSelector.tsx`
- `src/components/checkout/GiftOption.tsx`
- `src/components/checkout/OrderSummary.tsx`
- `src/components/checkout/PromoCodeInput.tsx`

Order success:

- `src/pages/OrderSuccess.tsx`: reads `session_id` or legacy `order_id`, invokes `verify-payment`, retries with exponential delay, clears cart on paid/shipped.

KEY: PAYMENTS
Payment/fulfillment functions:

- `supabase/functions/create-vipps-checkout/index.ts`: creates Vipps ePayment and likely stores a pending order or intent. Uses Vipps token/API headers and rate limiting.
- `supabase/functions/vipps-callback/index.ts`: handles Vipps callbacks, verifies webhook when configured, fetches payment details, optionally captures/cancels, then invokes shipping label and confirmation email.
- `supabase/functions/refund-vipps-payment/index.ts`: admin refund/cancel flow for Vipps orders.
- `supabase/functions/create-checkout/index.ts`: Stripe checkout flow. It stores checkout intent data rather than creating an order before payment.
- `supabase/functions/stripe-webhook/index.ts`: Stripe webhook fulfillment path.
- `supabase/functions/verify-payment/index.ts`: success page fallback for Stripe session ids and legacy/Vipps order ids.
- `supabase/functions/_shared/fulfillment.ts`: idempotent Stripe fulfillment. Creates `orders` and `order_items`, marks paid, increments promo usage, clears signup discount, invokes `create-shipping-label` and `send-order-confirmation`.

Important behavior:

- `orders.stripe_session_id` unique index is used to dedupe Stripe fulfillment.
- Stock decrement/restore is mostly database-trigger driven around paid/refunded statuses.
- `checkout_intents` stores cart/customer/billing/shipping/promo/gift details until Stripe payment confirms.

KEY: EDGE-FUNCTIONS
Supabase Edge Functions:

- `_shared/email-brand.ts`: branded email HTML helpers.
- `_shared/fulfillment.ts`: Stripe order creation and post-payment side effects.
- `_shared/rate-limit.ts`: public form CORS and simple IP-hash rate limiting via `public_form_rate_limit`.
- `create-checkout`: Stripe checkout.
- `create-shipping-label`: Bring shipping label creation.
- `create-vipps-checkout`: Vipps checkout creation.
- `delete-customer-account`: admin/customer account deletion helper.
- `join-waitlist`: public waitlist insert with rate limit.
- `process-email-queue`: Lovable email queue processor, JWT required in config.
- `refund-vipps-payment`: Vipps refund/cancel.
- `send-contact-reply`: admin contact reply email.
- `send-order-confirmation`: order confirmation email.
- `send-password-reset`: password reset email.
- `send-shipped-notification`: shipment email.
- `send-signup-discount`: signup welcome/promo email.
- `send-waitlist-notification`: restock notification email.
- `stripe-webhook`: Stripe webhook.
- `submit-contact`: contact form insert with rate limit.
- `validate-promo`: validates promo codes.
- `verify-payment`: payment confirmation/fallback.
- `vipps-callback`: Vipps webhook/callback.

KEY: EDGE-CONFIG
`supabase/config.toml`:

- Project id: `okpgpwxgmbzgktvleyhc`.
- `verify_jwt = false` for most public/admin-invoked functions.
- `process-email-queue` has `verify_jwt = true`.
- Listed `cleanup-pending-orders` has JWT false in config, but no matching function directory appeared in the repo scan.

KEY: EMAIL
Email infrastructure:

- Migration `20260529092316_email_infra.sql` creates log/state/suppression/unsubscribe tables and helper RPCs.
- `supabase/functions/process-email-queue/index.ts` uses `@lovable.dev/email-js`, `LOVABLE_API_KEY`, optional `LOVABLE_SEND_URL`.
- SMTP-based functions include order confirmation/shipped/contact/password/signup emails; env names include `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_TLS`.
- `src/components/admin/AdminNewsletter.tsx` manages newsletter subscribers.
- `src/hooks/useNewsletter.ts` handles newsletter form submit.
- `src/components/NewsletterPopup.tsx` uses sessionStorage to avoid repeated popups.

KEY: CONTACT-WAITLIST
Contact:

- `src/pages/Contact.tsx` invokes `submit-contact`.
- `src/components/admin/AdminContactMessages.tsx` reads `contact_messages`, marks read, invokes `send-contact-reply`.
- `supabase/functions/submit-contact/index.ts` rate limits and inserts.

Waitlist:

- `src/components/ProductModalV2.tsx` inserts into `waitlist` directly for product modal waitlist signups.
- `supabase/functions/join-waitlist/index.ts` also exists as a rate-limited public function.
- `src/components/admin/AdminWaitlist.tsx` invokes `send-waitlist-notification`.
- Restock notification trigger was introduced in migrations around `app_config`.

KEY: ACCOUNT
Customer account:

- `src/pages/Account.tsx`: requires user; reads/updates profile full name and shows purchase history.
- `src/hooks/usePurchaseHistory.ts`: reads orders with order items/products.
- `profiles` links to auth users and stores email/name/phone/signup discount.
- Order read policies include both `user_id` and email-based access according to migrations.

KEY: SEO
SEO handling:

- `src/components/SEO.tsx`: Helmet-based title, meta, canonical, OG, optional JSON-LD.
- Storefront and product pages provide schema.org data.
- Checkout/admin/order-success generally use `noindex`.
- `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt` exist.

KEY: SECURITY
Security notes:

- `public/_headers` defines CSP, frame denial, HSTS, referrer policy, permissions policy.
- `supabase/functions/_shared/rate-limit.ts` restricts CORS origins to `sanu.no`, `www.sanu.no`, Lovable app/project domains.
- Admin UI relies on `has_role` RPC, not just route hiding.
- Admin session storage is isolated from customer auth storage.
- Many functions have `verify_jwt = false`; rely on service role, function-level auth checks, CORS, or called contexts. Review before adding sensitive public entry points.
- Do not edit generated `src/integrations/supabase/types.ts` directly.

KEY: TESTS
Testing:

- `vitest.config.ts` uses jsdom, globals, setup file `src/test/setup.ts`.
- `src/test/example.test.ts` exists.
- Current test coverage looks minimal. For risky changes, add focused tests or at least run `npm run build`.

KEY: KNOWN-QUIRKS
Things to verify before large changes:

- Checkout comments mention Stripe-only/Vipps disabled, but submit currently invokes `create-vipps-checkout` and UI says pay with Vipps.
- `supabase/config.toml` lists `cleanup-pending-orders`, but no function folder showed in `rg --files`.
- `README.md` is empty.
- `dist/` was present in pasted structure but ignored by `rg --files`; treat it as generated output.
- Some source comments/text display mojibake in PowerShell output for Norwegian punctuation. Avoid introducing more encoding churn unless intentionally fixing file encoding.

KEY: QUICK-START-BY-TASK
Product display bug:

- Start at `src/hooks/useProducts.ts`, then `src/pages/Index.tsx`, `src/components/ProductGrid.tsx`, `src/components/ProductGroupCard.tsx`, `src/components/ProductModalV2.tsx`, `src/lib/productI18n.ts`.

Product admin/stock bug:

- Start at `src/components/admin/AdminProductManager.tsx`, `src/components/admin/AdminInventory.tsx`, `src/components/admin/StockMovementLog.tsx`, `supabase/migrations/*stock*`, and stock triggers in migrations.

Checkout/payment bug:

- Start at `src/pages/Checkout.tsx`, `src/components/checkout/*`, `supabase/functions/create-vipps-checkout`, `supabase/functions/create-checkout`, `supabase/functions/verify-payment`, `supabase/functions/_shared/fulfillment.ts`.

Order success bug:

- Start at `src/pages/OrderSuccess.tsx`, then `supabase/functions/verify-payment`, `supabase/functions/vipps-callback`, `supabase/functions/stripe-webhook`.

Admin auth bug:

- Start at `src/pages/AdminLogin.tsx`, `src/hooks/useAdminAuth.ts`, `src/integrations/supabase/admin-client.ts`, RPC `has_role` in migrations/types.

Customer auth bug:

- Start at `src/contexts/AuthContext.tsx`, `src/hooks/useAuth.ts`, `src/components/auth/AuthModal.tsx`, `src/pages/ResetPassword.tsx`, `src/lib/authRedirect.ts`.

Cart bug:

- Start at `src/contexts/CartContext.tsx`, `src/hooks/useCartSync.ts`, `src/components/CartDrawer.tsx`, `src/components/AddedToCartModal.tsx`.

i18n/copy bug:

- Start at `src/i18n/locales/no.json`, `src/i18n/locales/en.json`, then the component using `t("key")`.

Email bug:

- Start at relevant `supabase/functions/send-*`, `_shared/email-brand.ts`, `process-email-queue`, and migration `20260529092316_email_infra.sql`.

Policy/about route bug:

- Start at `src/pages/About.tsx`, `src/pages/Policy.tsx`, `src/lib/urls.ts`, and locale JSON.

KEY: FILE-MAP
Top-level map:

- `src/pages`: route-level screens.
- `src/components`: storefront/common components.
- `src/components/admin`: admin dashboard tab bodies.
- `src/components/auth`: auth dialogs/menus.
- `src/components/checkout`: checkout form parts.
- `src/components/ui`: shadcn/Radix UI primitives.
- `src/contexts`: app-level providers for auth, cart, section tracking.
- `src/hooks`: data and UI hooks.
- `src/lib`: shared constants/types/URLs/localization/helpers.
- `src/i18n`: i18next setup and locale files.
- `src/integrations/supabase`: Supabase clients and generated types.
- `src/types`: richer shared domain types, currently order types.
- `src/test`: Vitest setup and example.
- `public`: static images, SEO/public files, hosting headers.
- `supabase/functions`: Deno edge functions.
- `supabase/migrations`: SQL migrations/RLS/triggers/RPC.
- `scripts`: image conversion scripts.

KEY: NOTE-MAINTENANCE
When changing architecture, update this file with:

- The date.
- A new or existing `KEY:` anchor.
- The source files that own the behavior.
- Any command that quickly rediscovers the behavior with `rg`.
