import { getColorSlugFromHex } from "@/lib/colors";

// Single source of truth for application URLs.
// All internal links should reference ROUTES.* instead of hard-coded strings.

export const ROUTES = {
  home: "/",
  products: "/produkter",
  contact: "/kontakt",
  about: {
    story: "/om-oss/historie",
    craft: "/om-oss/handverk",
  },
  policies: {
    shipping: "/retningslinjer/frakt",
    returns: "/retningslinjer/retur",
    payment: "/retningslinjer/betaling",
    terms: "/retningslinjer/vilkar",
  },
  product: (slug: string) => `/produkt/${encodeURIComponent(slug)}`,
  checkout: "/checkout",
  orderSuccess: "/order-success",
} as const;

export const getProductRouteSlug = (product: { id: string | number; slug?: string | null }) => {
  const slug = product.slug?.trim();
  return slug || String(product.id);
};

// Map URL slug used in routes to the i18n key suffix used for content.
export const ABOUT_SLUG_TO_KEY: Record<string, "story" | "ourCraft"> = {
  historie: "story",
  handverk: "ourCraft",
};

export const POLICY_SLUG_TO_KEY: Record<string, string> = {
  frakt: "shippingPolicy",
  retur: "returnRefundPolicy",
  betaling: "paymentPolicy",
  terms: "termsConditions",
  vilkar: "termsConditions",
};

export const FOOTER_ROUTES = {
  explore: [
    { labelKey: "footer.links.ourAnimals", path: "/", scrollTo: "baby-produkter" },
    { labelKey: "footer.links.ourStory", path: ROUTES.about.story },
    { labelKey: "footer.links.ourCraft", path: ROUTES.about.craft },
    { labelKey: "footer.links.contactUs", path: ROUTES.contact },
  ],
  policies: [
    { labelKey: "footer.policyLinks.shippingPolicy", path: ROUTES.policies.shipping },
    { labelKey: "footer.policyLinks.returnRefundPolicy", path: ROUTES.policies.returns },
    { labelKey: "footer.policyLinks.paymentPolicy", path: ROUTES.policies.payment },
    { labelKey: "footer.policyLinks.termsConditions", path: ROUTES.policies.terms },
  ],
};

export const PATH_TO_SECTION: Record<string, string> = {
  "/": "home",
  "/baby-produkter": "baby-produkter",
  "/hunde-produkter": "hunde-produkter",
  "/historien": "historien",
};

export const SECTION_TO_PATH: Record<string, string> = {
  home: "/",
  "home-mobile": "/",
  "baby-produkter": "/baby-produkter",
  "hunde-produkter": "/hunde-produkter",
  historien: "/historien",
};

const PRODUCT_SLUG_HEX_RE = /-([a-f0-9]{6})$/i;
const PRODUCT_SLUG_SUFFIX_RE = /-[a-f0-9]{6,}$/i;

export const normalizeProductSlug = (slug?: string | null) => {
  if (!slug) return "";
  const hexMatch = slug.match(PRODUCT_SLUG_HEX_RE);
  if (hexMatch) {
    const colorSlug = getColorSlugFromHex(hexMatch[1]);
    if (colorSlug) return slug.replace(PRODUCT_SLUG_HEX_RE, `-${colorSlug}`);
    return slug.replace(PRODUCT_SLUG_HEX_RE, "");
  }
  return slug.replace(PRODUCT_SLUG_SUFFIX_RE, "");
};
