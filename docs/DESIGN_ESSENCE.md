# Sanu Design Essence

KEY: DESIGN-INDEX
Last scanned: 2026-06-03
Purpose: keep new website additions visually and behaviorally aligned with the existing Sanu storefront.

Use this before adding new UI:

```powershell
rg "KEY:" docs/DESIGN_ESSENCE.md
rg "KEY: DESIGN-DO" docs/DESIGN_ESSENCE.md
rg "KEY: DESIGN-COLOR" docs/DESIGN_ESSENCE.md
rg "KEY: DESIGN-COMPONENTS" docs/DESIGN_ESSENCE.md
rg "KEY: DESIGN-CHECKLIST" docs/DESIGN_ESSENCE.md
```

KEY: DESIGN-SUMMARY
Sanu should feel warm, handmade, soft, trustworthy, and quietly premium. It is a Scandinavian baby/product storefront with Nepal craft storytelling, not a generic SaaS app and not a loud toy store.

The design depends on:

- Real product and workshop photography.
- Warm eggshell backgrounds with subtle textile/plaid texture.
- Rounded, friendly commerce controls.
- Bold, simple typography with generous line height.
- Small craft details: stitches, soft rings, subtle shadows, color swatches, tiny badges.
- Calm motion that reveals content rather than performing.
- Norwegian-first copy with English fallback.

KEY: DESIGN-NORTH-STAR
If a new addition feels off, check it against this sentence:

Sanu is a soft handmade product shop where every screen should feel like a calm shelf, a real craft story, or a trustworthy checkout step.

Avoid making new sections feel like:

- A tech landing page.
- A dark luxury fashion page.
- A loud cartoon/toy page.
- A generic shadcn dashboard.
- A flat unstyled form dropped into a warm storefront.

KEY: DESIGN-VOICE
Copy should be friendly, direct, and gentle. It should not over-explain the interface.

Good voice traits:

- Short headings.
- Warm but practical body copy.
- Product benefits written plainly.
- Norwegian defaults, with English equivalents in locale files.
- Avoid marketing buzzwords, all-caps shouting, and technical labels in customer-facing text.

Examples of existing tone:

- Handmade, organic cotton, safe, microplastic-free, women in Nepal.
- "Back to shop", "Add to cart", "Waitlist", "In stock", "Out of stock".
- Story sections use emotional but grounded language.

KEY: DESIGN-COLOR
Main tokens live in `src/index.css`.

Core palette:

- `--background`: warm eggshell.
- `--foreground`: warm brown/charcoal text.
- `--card`: near-white warm card.
- `--primary`: calm teal, used for main CTAs and highlight icons.
- `--secondary`: warm cream.
- `--accent`: coral, used sparingly for badges/highlights.
- `--muted`: soft neutral.
- `--destructive`: normal destructive red.

Usage rules:

- Customer storefront should mostly use `bg-background`, `bg-card`, `bg-primary`, `bg-secondary`, `bg-muted`, `bg-accent`.
- Avoid introducing a strong new dominant hue. Small status colors are okay: emerald for success/in stock, amber/orange for waitlist/out of stock.
- Prefer token classes over hard-coded colors. If a hard-coded color is needed, make sure it harmonizes with the warm/teal/coral palette.
- Do not turn a new section into a single-hue theme. Keep warmth, teal, and coral in balance.

KEY: DESIGN-BACKGROUNDS
Existing background language:

- `bg-plaid-soft`: soft eggshell textile grid for main home sections.
- `bg-plaid-warm`: warmer product band.
- Cards are usually `bg-card` on warm backgrounds.
- Checkout/admin surfaces are cleaner and more utilitarian, usually `bg-background` with cards.

Additions should:

- Use full-width warm/plaid bands for storefront sections.
- Use cards for repeated products, forms, modals, and contained tools.
- Avoid nested cards.
- Avoid decorative gradient blobs/orbs as a new motif.
- Use image-led hero/story moments rather than abstract SVG decoration.

KEY: DESIGN-TYPOGRAPHY
Typography:

- Font: Nunito.
- Headings are bold/black, rounded and friendly.
- Body text uses comfortable line heights: around `leading-relaxed`, `leading-[1.7]`, or `leading-[1.8]` for story copy.
- Small labels often use uppercase with wide tracking on story pages, but do this sparingly.

Scale:

- Home hero can use very large type on desktop.
- Product cards use compact type.
- Checkout/admin headings are restrained and work-focused.
- Avoid viewport-width font sizing.
- Avoid negative letter spacing.

KEY: DESIGN-LAYOUT
Layout patterns:

- Use `container` from Tailwind config for page width.
- Storefront sections are full-width bands with constrained content.
- Product grids are 2 columns on small screens and 3 columns on large screens.
- Story pages use max width around `max-w-5xl` or `max-w-6xl`, with large vertical spacing.
- Checkout uses a 5-column desktop grid: form on the left, sticky summary on the right.
- Mobile checkout uses a sticky bottom total/action bar.

Spacing:

- Storefront sections breathe, but product grids stay compact enough to browse.
- Product cards use `p-4 sm:p-5`.
- Checkout cards use predictable `CardHeader`, `CardTitle`, `CardContent`.
- Keep fixed-format elements stable with aspect ratios: product images are square, story images often `4/3`, `4/5`, or wide hero ratios.

KEY: DESIGN-IMAGERY
Images are central to Sanu. New visual sections should use real product, founder, workshop, craft, or model imagery when possible.

Current image style:

- Product cards: square, object-cover.
- Product modal: object-contain on a soft stone background.
- Story pages: real photos with rounded corners, subtle ring/shadow, sometimes gradient overlay.
- Hero: product photo card with gradient overlay and badge.

Rules:

- Prefer `OptimizedImage` for app images.
- Always provide meaningful alt text, usually from i18n.
- Use `loading="eager"` and `fetchPriority="high"` only for first-viewport images.
- Use stable `width`, `height`, and `sizes`.
- Avoid dark, blurry, cropped stock-like images when users need to inspect products.

KEY: DESIGN-COMPONENTS
Common component language:

- Buttons: rounded-full for primary customer actions.
- Icon buttons: circular or ghost with lucide icons.
- Cards: product and form cards, usually with `border-border/50`, soft shadows on hover, and image-first layout.
- Badges: small, rounded, high contrast, used for bestseller, stock, status.
- Color variants: circular swatches with border/ring.
- Dialogs/drawers: rounded on desktop, full-height drawer on mobile for product detail.
- Tooltips: compact dark foreground background with light text.

Customer-facing CTAs:

- Primary action: `bg-primary text-primary-foreground hover:bg-primary/90`.
- Product add-to-cart: rounded-full, ShoppingBag icon, bold text.
- Out-of-stock/waitlist: orange/amber bordered treatment.
- Secondary navigation: ghost/outline, restrained.

KEY: DESIGN-MOTION
Motion libraries:

- Framer Motion for product/hero/newsletter animation.
- AOS for story page reveal animations.
- Embla carousel for mobile hero carousel.

Motion principles:

- Use short, soft reveal movement: opacity + slight y offset.
- Product cards animate once into view with stagger.
- Hover lifts should be subtle: small translate, soft shadow, small image scale.
- Marquee is acceptable for the welcome banner because it is narrow and informational.
- Avoid excessive animations in checkout/admin flows.

Typical timings:

- Reveal duration around `0.3s` to `0.7s`.
- Product card stagger around `0.06s`.
- Hover image scale around `1.04` to `1.05`.

KEY: DESIGN-STOREFRONT
Storefront additions should feel like one of these:

- Product shelf: grid/list, image-first, price/stock/action clear.
- Craft story: real photo plus readable story copy.
- Trust/promise moment: simple icon, brief supporting text, warm background.
- Newsletter/account prompt: compact modal/card, not a huge marketing takeover.

Use:

- Warm backgrounds.
- Real images.
- Bold friendly headings.
- Product/category routes from `src/lib/urls.ts`.
- i18n copy in both locale files.

Avoid:

- Huge abstract marketing blocks.
- Dense feature cards.
- Overly glossy gradients.
- UI copy that explains how to use basic controls.

KEY: DESIGN-PRODUCTS
Product additions must preserve browsing clarity.

Patterns to follow:

- `ProductGroupCard`: square image, stock/bestseller badges, localized name/tagline, color dots, price, add/waitlist action.
- `ProductList`: flat all-products version with the same image/card/action language.
- `ProductModalV2`: detail surface with image focus, variants, price, stock pill, share button, add/waitlist, about/care sections.

Product UI rules:

- Price is always visible and visually strong.
- Stock status must be clear before action.
- Color variants should be visible as swatches, not text-only.
- Cards should be clickable, but internal buttons must stop propagation.
- Add-to-cart never allows more than current stock.

KEY: DESIGN-STORY
About/craft/story additions:

- Use real photography and generous spacing.
- Use large bold headings and readable muted body copy.
- Use `data-aos` reveal if the page already uses AOS.
- Pair image and text on desktop, stacked on mobile.
- Use subtle rings/shadows and rounded image containers.
- Keep the story grounded in Sanu, Nepal, founders, cotton, craft, safety, and fair work.

KEY: DESIGN-CHECKOUT
Checkout additions should be quieter and more task-focused than storefront sections.

Follow:

- Sticky top header with back link and concise title.
- Cards for each step: delivery, contact, address, billing, gift, promo, summary.
- Lucide icon next to each section title.
- Clear validation states under fields.
- Mobile bottom bar for primary payment action.
- Keep labels and helper text short.

Avoid:

- Decorative hero content.
- Heavy animation.
- Nonessential story text.
- Hidden costs or ambiguous totals.

KEY: DESIGN-ADMIN
Admin additions should be operational, dense, and predictable.

Follow:

- Tabs for major admin areas.
- Tables for order/customer/inventory lists.
- Badges for statuses.
- Small icon buttons for repeated row actions.
- Confirmation dialogs for destructive or irreversible actions.
- Language toggle and logout remain in the admin header.

Admin should not inherit the playful storefront composition. It can use the same tokens, but it should prioritize scanning and repeated work.

KEY: DESIGN-I18N
Every user-visible new string should go into both locale files:

- `src/i18n/locales/no.json`
- `src/i18n/locales/en.json`

Use Norwegian as the fallback mental model. If product data has localized DB fields, use `localizeProduct(product, locale)` rather than manually choosing fields in many places.

KEY: DESIGN-ACCESSIBILITY
Baseline expectations:

- Icon-only buttons need `aria-label`.
- Images need meaningful alt text.
- Dialogs need title/description or screen-reader equivalents.
- Clickable cards with inner buttons must not create confusing click behavior.
- Buttons must remain readable on mobile.
- Text must not overflow cards/buttons.
- Focus rings should remain visible.
- Motion should not be essential to understanding.

KEY: DESIGN-IMPLEMENTATION
When implementing new UI:

- Reuse existing shadcn components from `src/components/ui`.
- Use lucide icons.
- Use `OptimizedImage`.
- Use `ROUTES` and URL helpers from `src/lib/urls.ts`.
- Use `BUSINESS` from `src/lib/constants.ts` for company details.
- Use `useProducts`, `useCollections`, and `useSiteSettings` rather than duplicating Supabase queries if the data already has a hook.
- Use React Query for async reads when matching existing patterns.
- Keep customer and admin auth clients separate.

KEY: DESIGN-DO
Do:

- Keep the product or craft story visible.
- Use warm, calm surfaces.
- Make primary actions rounded and obvious.
- Use real imagery before illustration.
- Keep forms simple and grouped.
- Make mobile layouts first-class.
- Keep admin useful and compact.
- Add i18n keys with every UI addition.
- Run at least `npm run build` after meaningful frontend changes.

KEY: DESIGN-DONT
Do not:

- Add a generic marketing hero when the task is an app/shop feature.
- Add unrelated decorative blobs, abstract SVGs, or heavy gradients.
- Use cold blue/slate SaaS styling as the dominant look.
- Use purple as a dominant page theme.
- Hide product prices or stock state.
- Put cards inside cards for layout decoration.
- Add visible instructions for obvious UI.
- Let text overflow compact buttons or cards.
- Hand-edit generated Supabase types.

KEY: DESIGN-CHECKLIST
Before finishing a new website addition:

- Does it use Sanu tokens and existing layout patterns?
- Does it include real/product/story imagery when the section needs visual weight?
- Does it work on mobile without text overlap?
- Are product price, stock, and actions clear?
- Are all new strings in `no.json` and `en.json`?
- Are icons from lucide and icon buttons labeled?
- Are images using `OptimizedImage` with sizes and alt text?
- Does checkout/admin stay task-focused?
- Did you run `npm run build` for meaningful changes?

KEY: DESIGN-REFERENCE-FILES
Read these when matching an existing pattern:

- Global tokens: `src/index.css`, `tailwind.config.ts`
- Routes: `src/lib/urls.ts`
- Business constants: `src/lib/constants.ts`
- i18n: `src/i18n/index.ts`, `src/i18n/locales/no.json`, `src/i18n/locales/en.json`
- Header/navigation: `src/components/Header.tsx`
- Home layout: `src/pages/Index.tsx`
- Hero desktop: `src/components/Hero.tsx`
- Hero mobile: `src/components/HeroCarousel.tsx`
- Product grid: `src/components/ProductGrid.tsx`, `src/components/ProductGroupCard.tsx`
- Product list: `src/components/ProductList.tsx`
- Product detail: `src/components/ProductModalV2.tsx`
- Cart: `src/components/CartDrawer.tsx`, `src/contexts/CartContext.tsx`
- Checkout: `src/pages/Checkout.tsx`, `src/components/checkout/*`
- Story: `src/components/OurStory.tsx`, `src/components/OurPromise.tsx`, `src/components/OurCraftTimeline.tsx`
- Footer/newsletter: `src/components/Footer.tsx`, `src/components/NewsletterPopup.tsx`
- Admin shell: `src/pages/Admin.tsx`, `src/components/admin/*`

KEY: DESIGN-SKILL-NOTE
External design skills were not required for this pass. The repo has a strong enough local design system to document directly, and using the existing product/storefront patterns is safer than importing generic advice. If a future task asks for a new capability outside the current style, consider installing a relevant skill then.

