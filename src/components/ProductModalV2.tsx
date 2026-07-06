import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import { Product } from "@/lib/types";
import { localizeProduct, type Locale } from "@/lib/productI18n";
import { useProducts } from "@/hooks/useProducts";
import { supabase } from "@/integrations/supabase/client";
import { X, ChevronLeft, ChevronRight, Sparkles, Ruler, Droplets, ChevronDown, ChevronUp, Share2, Bell } from "lucide-react";
import { getProductRouteSlug, ROUTES } from "@/lib/urls";
import { preloadOptimizedImage } from "@/lib/images";
import OptimizedImage from "@/components/ui/OptimizedImage";
import ProductPrice from "@/components/ProductPrice";
import { toast } from "sonner";
import { useCart } from "@/contexts/CartContext";
import { isComingSoon, isSellable } from "@/lib/productStatus";

interface ProductModalV2Props {
  product: Product | null;
  variants?: Product[];
  open: boolean;
  onClose: () => void;
  onAddToCart: (product: Product) => void;
  isLoading?: boolean;
}

const SectionDivider = () => (
  <div className="flex items-center gap-4 py-4">
    <div className="flex-1 h-px bg-stone-200 dark:bg-stone-700" />
  </div>
);

const MotionOptimizedImage = motion(OptimizedImage);

const getProductShareUrl = (product: Product) => {
  return window.location.origin + "/produkt/" + encodeURIComponent(getProductRouteSlug(product));
};

const copyTextToClipboard = async (text: string) => {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
};

const VariantImagePicker = ({
  variants,
  current,
  locale,
  onSelect,
}: {
  variants: Product[];
  current: Product;
  locale: Locale;
  onSelect: (variant: Product) => void;
}) => {
  if (variants.length <= 1) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {variants.map((variant, index) => {
        const loc = localizeProduct(variant, locale);
        const selected = variant.id === current.id;

        return (
          <button
            key={variant.id}
            type="button"
            onClick={() => onSelect(variant)}
            title={variant.color || loc.name}
            aria-label={`Show variant ${index + 1}${variant.color ? `: ${variant.color}` : ""}`}
            aria-current={selected}
            className={`relative h-12 w-12 overflow-hidden rounded-lg border bg-white shadow-sm transition hover:scale-105 hover:border-primary ${
              selected ? "border-primary ring-2 ring-primary/30 ring-offset-1" : "border-stone-300"
            }`}
          >
            <OptimizedImage
              src={variant.image_url}
              alt={`${loc.name} – Sanu håndlaget kosedyr`}
              className="h-full w-full object-contain p-1"
              loading="lazy"
              width={96}
              height={96}
              sizes="48px"
            />
          </button>
        );
      })}
      {current.color && <span className="text-xs text-muted-foreground">{current.color}</span>}
    </div>
  );
};

const WaitlistSignup = ({
  product,
  locale,
  className,
}: {
  product: Product;
  locale: Locale;
  className?: string;
}) => {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const loc = localizeProduct(product, locale);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast.error(t("waitlistForm.invalidEmail"));
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke<{ ok?: boolean; alreadyOnList?: boolean; error?: string }>(
        "join-waitlist",
        { body: { email: trimmed, product_id: product.id } },
      );

      if (error || !data?.ok) {
        const errMsg = (error as { message?: string } | null)?.message ?? data?.error ?? "";
        if (/already|duplicate|unique/i.test(errMsg)) {
          toast.error(t("waitlistForm.alreadyOnList"));
          return;
        }
        throw error ?? new Error(errMsg || "waitlist_failed");
      }

      if (data.alreadyOnList) {
        toast.error(t("waitlistForm.alreadyOnList"));
        return;
      }


      toast.success(t("waitlistForm.success"));
      setSubmitted(true);
      setEmail("");
    } catch (err) {
      console.error("Waitlist signup failed:", err);
      toast.error(t("waitlistForm.error"));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div
        className={`rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm dark:border-emerald-900/60 dark:bg-emerald-950/30 ${
          className || ""
        }`}
      >
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-white">
            <Bell className="h-4 w-4" />
          </div>
          <p className="text-sm font-semibold">{t("waitlistForm.joined")}</p>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {t("waitlistForm.joinedDescription", { product: loc.name })}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm dark:border-amber-900/60 dark:bg-amber-950/30 space-y-3 ${
        className || ""
      }`}
    >
      <div className="flex items-start gap-2">
        <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-amber-500 text-white">
          <Bell className="h-4 w-4" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">{t("waitlistForm.title")}</p>
          <p className="text-xs text-muted-foreground">
            {t("waitlistForm.description", { product: loc.name })}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("waitlistForm.emailPlaceholder")}
          className="h-10 bg-white/80 dark:bg-stone-900/60"
          required
        />
        <Button
          type="submit"
          className="h-10 rounded-full font-semibold bg-foreground text-background hover:bg-foreground/90"
          disabled={submitting}
        >
          {submitting ? t("waitlistForm.sending") : t("waitlistForm.submit")}
        </Button>
      </div>
    </form>
  );
};

type Labels = {
  bestseller: string;
  inStock: string;
  outOfStock: string;
  comingSoon: string;
  soldOut: string;
  addToCart: string;
  about: string;
  care: string;
  readMore: string;
  showLess: string;
  productDetails: string;
  linkCopied: string;
};

const useLabels = (): { labels: Labels; locale: Locale } => {
  const { t, i18n } = useTranslation();
  const locale: Locale = i18n.language?.toLowerCase().startsWith("en") ? "en" : "no";
  const labels: Labels = {
    bestseller: t("product.bestseller", { defaultValue: locale === "en" ? "Bestseller" : "Bestselger" }),
    inStock: t("product.inStock", { defaultValue: locale === "en" ? "In stock" : "På lager" }),
    outOfStock: t("product.outOfStock", { defaultValue: locale === "en" ? "Out of stock" : "Utsolgt" }),
    comingSoon: t("products.comingSoon", { defaultValue: locale === "en" ? "Coming soon" : "Kommer snart" }),
    soldOut: t("product.soldOut", { defaultValue: locale === "en" ? "Sold out" : "Utsolgt" }),
    addToCart: t("product.addToCart", { defaultValue: locale === "en" ? "Add to cart" : "Legg i kurv" }),
    about: t("product.about", { defaultValue: locale === "en" ? "About" : "Om" }),
    care: t("product.care", { defaultValue: locale === "en" ? "Care" : "Pleie" }),
    readMore: t("product.readMore", { defaultValue: locale === "en" ? "Read more" : "Les mer" }),
    showLess: t("product.showLess", { defaultValue: locale === "en" ? "Show less" : "Vis mindre" }),
    productDetails: t("product.details", { defaultValue: locale === "en" ? "Product details" : "Produktdetaljer" }),
    linkCopied: t("products.linkCopied", {
      defaultValue: locale === "en" ? "Link copied to clipboard" : "Lenke kopiert til utklippstavlen",
    }),
  };
  return { labels, locale };
};

const ProductModalV2Content = ({
  current,
  variants,
  isOutOfStock,
  isComingSoonProduct,
  isMobile,
  onClose,
  onAddClick,
  setActiveVariant,
  activeVariantIdx,
  locale,
  labels,
}: {
  current: Product;
  variants: Product[];
  isOutOfStock: boolean;
  isComingSoonProduct: boolean;
  isMobile: boolean;
  onClose: () => void;
  onAddClick: () => void;
  setActiveVariant: (v: Product) => void;
  activeVariantIdx: number;
  locale: Locale;
  labels: Labels;
}) => {
  const currentIndex = activeVariantIdx >= 0 ? activeVariantIdx : 0;
  const goPrev = () => setActiveVariant(variants[(currentIndex - 1 + variants.length) % variants.length]);
  const goNext = () => setActiveVariant(variants[(currentIndex + 1) % variants.length]);
  const [showAbout, setShowAbout] = useState(false);
  const loc = localizeProduct(current, locale);
  const handleShare = async () => {
    const url = getProductShareUrl(current);
    if (!url) return;

    await copyTextToClipboard(url);
    toast.success(labels.linkCopied);
  };

  return (
    <div className={`flex h-full min-h-0 ${isMobile ? "flex-col" : "md:flex-row"}`}>
      <div className={`relative shrink-0 bg-stone-100 dark:bg-stone-900 ${isMobile ? "h-80" : "md:w-[480px] md:h-full"}`}>
        <div className="absolute inset-3 rounded-xl overflow-hidden shadow-sm">
          <div className="relative w-full h-full bg-white dark:bg-stone-800">
            <AnimatePresence mode="popLayout">
              <MotionOptimizedImage
                key={current.id}
                src={current.image_url}
                alt={`${loc.name} – Sanu håndlaget kosedyr`}
                width={1000}
                height={1000}
                quality={76}
                resize="contain"
                loading="eager"
                fetchPriority="high"
                srcSetWidths={[480, 720, 960, 1200]}
                sizes="(min-width: 768px) 480px, 90vw"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0 w-full h-full object-contain p-6"
              />
            </AnimatePresence>
          </div>
        </div>

        {current.is_bestseller && !isComingSoonProduct && !isOutOfStock && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="absolute left-6 top-6 z-10">
            <Badge className="bg-amber-500 text-white shadow-lg font-bold px-3 py-1">
              <Sparkles className="w-3 h-3 mr-1" />
              {labels.bestseller}
            </Badge>
          </motion.div>
        )}

        {variants.length > 1 && (
          <>
            <button onClick={goPrev} aria-label="Previous variant" className="absolute left-6 top-1/2 -translate-y-1/2 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-lg border border-stone-200 transition-all hover:scale-105">
              <ChevronLeft className="h-4 w-4 text-stone-700" />
            </button>
            <button onClick={goNext} aria-label="Next variant" className="absolute right-6 top-1/2 -translate-y-1/2 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-lg border border-stone-200 transition-all hover:scale-105">
              <ChevronRight className="h-4 w-4 text-stone-700" />
            </button>
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2 z-10" role="tablist" aria-label="Product variants">
              {variants.map((v, i) => (
                <button key={v.id} onClick={() => setActiveVariant(variants[i])} aria-label={`Show variant ${i + 1}${v.color ? `: ${v.color}` : ""}`} aria-current={i === currentIndex} className={`h-2 rounded-full transition-all ${i === currentIndex ? "w-5 bg-primary" : "w-2 bg-stone-400"}`} />
              ))}
            </div>
          </>
        )}
      </div>

      <div className={`min-h-0 flex-1 overflow-y-auto scrollbar-hide ${isMobile ? "" : "md:w-[400px]"}`}>
        <div className="p-5 md:p-6 space-y-4">
          <div className="space-y-2">
            <h1 className="text-xl md:text-2xl font-black text-foreground leading-tight">{loc.name}</h1>
            <div className="flex items-center gap-3">
              <ProductPrice product={current} className="text-xl md:text-2xl font-black text-foreground" />
              <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${isComingSoonProduct || isOutOfStock ? "bg-orange-100 text-orange-700" : "bg-emerald-100 text-emerald-700"}`}>
                {isComingSoonProduct ? labels.comingSoon : isOutOfStock ? labels.outOfStock : labels.inStock}
              </span>
              <button type="button" aria-label={`Share ${loc.name}`} onClick={handleShare} className="shrink-0 p-1.5 rounded-full hover:bg-stone-100 transition-colors">
                <Share2 className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              {variants.length > 1 && (
                <VariantImagePicker variants={variants} current={current} locale={locale} onSelect={setActiveVariant} />
              )}
              {loc.dimensions && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Ruler className="w-3.5 h-3.5" />
                  <span>{loc.dimensions}</span>
                </div>
              )}
            </div>
          </div>

          <div className="pt-1">
            {isComingSoonProduct ? (
              <Button className="w-full h-11 rounded-full text-sm font-bold" variant="outline" disabled>
                {labels.comingSoon}
              </Button>
            ) : isOutOfStock ? (
              <WaitlistSignup product={current} locale={locale} />
            ) : (
              <Button className="w-full h-11 rounded-full text-sm font-bold bg-primary text-primary-foreground hover:bg-primary/90" onClick={onAddClick}>
                {labels.addToCart}
              </Button>
            )}
          </div>

          <SectionDivider />

          <div className="space-y-2">
            <button onClick={() => setShowAbout(!showAbout)} className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                <span className="text-sm font-bold text-foreground">{labels.about}</span>
              </div>
              {showAbout ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
            </button>
            <div className={`transition-all duration-100 overflow-hidden ${showAbout ? "max-h-[800px] opacity-100" : "max-h-[260px] opacity-100"}`}>
              
              <p className="text-sm text-muted-foreground leading-relaxed">{loc.description}</p>
              {showAbout && loc.long_description && (
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{loc.long_description}</p>
              )}
            </div>
            {loc.long_description && (
              <button onClick={() => setShowAbout(!showAbout)} className="text-xs font-semibold text-primary hover:underline">
                {showAbout ? labels.showLess : labels.readMore}
              </button>
            )}
          </div>

          {loc.care_instructions && loc.care_instructions.length > 0 && (
            <>
              <SectionDivider />
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-primary" />
                  <span className="text-sm font-bold text-foreground">{labels.care}</span>
                </div>
                <ul className="space-y-1">
                  {loc.care_instructions.map((instruction, idx) => (
                    <li key={idx} className="text-sm text-muted-foreground flex items-center gap-2">
                      <span className="w-1 h-1 rounded-full bg-primary/60" />
                      {instruction}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          <div className="h-2" />
        </div>
      </div>
    </div>
  );
};

const ProductModalV2Mobile = ({
  current,
  variants,
  isOutOfStock,
  isComingSoonProduct,
  onClose,
  onAddClick,
  setActiveVariant,
  activeVariantIdx,
  isLoading,
  locale,
  labels,
}: {
  current: Product | null;
  variants: Product[];
  isOutOfStock: boolean;
  isComingSoonProduct: boolean;
  onClose: () => void;
  onAddClick: () => void;
  setActiveVariant: (v: Product) => void;
  activeVariantIdx: number;
  isLoading?: boolean;
  locale: Locale;
  labels: Labels;
}) => {
  const [showFullAbout, setShowFullAbout] = useState(false);

  if (isLoading || !current) {
    return (
      <div className="p-4 space-y-4 animate-pulse">
        <div className="h-72 bg-stone-200 rounded-xl" />
        <div className="h-8 bg-stone-200 rounded w-3/4" />
        <div className="h-6 bg-stone-200 rounded w-1/4" />
      </div>
    );
  }

  const loc = localizeProduct(current, locale);
  const currentIndex = activeVariantIdx >= 0 ? activeVariantIdx : 0;
  const goPrev = () => setActiveVariant(variants[(currentIndex - 1 + variants.length) % variants.length]);
  const goNext = () => setActiveVariant(variants[(currentIndex + 1) % variants.length]);

  const handleShare = async () => {
    const url = getProductShareUrl(current);
    if (!url) return;

    await copyTextToClipboard(url);
    toast.success(labels.linkCopied);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-stone-50/30">
        <div className="relative h-64 bg-stone-100 rounded-xl overflow-hidden">
          <OptimizedImage
            src={current.image_url}
            alt={`${loc.name} – Sanu håndlaget kosedyr`}
            className="absolute inset-0 w-full h-full object-contain p-4"
            loading="eager"
            fetchPriority="high"
            quality={76}
            resize="contain"
            srcSetWidths={[360, 540, 720, 900]}
            width={900}
            height={900}
            sizes="(min-width: 768px) 50vw, 90vw"
          />

          {current.is_bestseller && !isComingSoonProduct && !isOutOfStock && (
            <Badge className="absolute left-4 top-4 bg-amber-500 text-white">
              <Sparkles className="w-3 h-3 mr-1" />
              {labels.bestseller}
            </Badge>
          )}

          {variants.length > 1 && (
            <>
              <button onClick={goPrev} aria-label="Previous variant" className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 shadow-md ring-1 ring-black/10 transition hover:scale-105">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button onClick={goNext} aria-label="Next variant" className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 shadow-md ring-1 ring-black/10 transition hover:scale-105">
                <ChevronRight className="h-5 w-5" />
              </button>
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5" role="tablist" aria-label="Product variants">
                {variants.map((v, i) => (
                  <button key={v.id} onClick={() => setActiveVariant(variants[i])} aria-label={`Show variant ${i + 1}${v.color ? `: ${v.color}` : ""}`} aria-current={i === currentIndex} className={`h-1.5 rounded-full ${i === currentIndex ? "w-5 bg-primary" : "w-1.5 bg-stone-400"}`} />
                ))}
              </div>
            </>
          )}
        </div>

        <div className="space-y-2">
          <h1 className="text-xl font-black">{loc.name}</h1>
          <div className="flex items-center justify-between">
            <ProductPrice product={current} className="text-lg font-black" />
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${isComingSoonProduct || isOutOfStock ? "bg-orange-100 text-orange-700" : "bg-emerald-100 text-emerald-700"}`}>
                {isComingSoonProduct ? labels.comingSoon : isOutOfStock ? labels.outOfStock : labels.inStock}
              </span>
              <button type="button" aria-label={`Share ${loc.name}`} onClick={handleShare} className="shrink-0 p-1.5 rounded-full hover:bg-stone-200 transition-colors">
                <Share2 className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            {variants.length > 1 && (
              <VariantImagePicker variants={variants} current={current} locale={locale} onSelect={setActiveVariant} />
            )}
            {loc.dimensions && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Ruler className="w-3.5 h-3.5" />
                <span>{loc.dimensions}</span>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <button onClick={() => setShowFullAbout(!showFullAbout)} className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              <span className="text-sm font-bold text-foreground">{labels.about}</span>
            </div>
            {showFullAbout ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
          </button>
          <div className={`transition-all duration-100 overflow-hidden ${showFullAbout ? "max-h-[800px] opacity-100" : "max-h-[260px] opacity-100"}`}>
            {loc.tagline && (
              <p className="text-sm font-semibold text-foreground leading-relaxed mb-1">{loc.tagline}</p>
            )}
            <p className="text-sm text-muted-foreground leading-relaxed">{loc.description}</p>
            {showFullAbout && loc.long_description && (
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{loc.long_description}</p>
            )}
          </div>
          {loc.long_description && (
            <button onClick={() => setShowFullAbout(!showFullAbout)} className="text-xs font-semibold text-primary hover:underline">
              {showFullAbout ? labels.showLess : labels.readMore}
            </button>
          )}
        </div>

        {loc.care_instructions && loc.care_instructions.length > 0 && (
          <div className="space-y-2 pt-2">
            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-primary" />
              <span className="text-sm font-bold text-foreground">{labels.care}</span>
            </div>
            <ul className="space-y-1">
              {loc.care_instructions.map((instruction, idx) => (
                <li key={idx} className="text-sm text-muted-foreground flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-primary/60" />
                  {instruction}
                </li>
              ))}
            </ul>
          </div>
        )}

        {isComingSoonProduct ? (
          <div className="sticky bottom-0 left-0 right-0 pt-1 pb-1 px-5 bg-stone-50/30 border-t border-stone-200">
            <Button className="w-full h-10 rounded-full font-bold" variant="outline" disabled>
              {labels.comingSoon}
            </Button>
          </div>
        ) : isOutOfStock ? (
          <WaitlistSignup product={current} locale={locale} className="mx-5 mb-4" />
        ) : (
          <div className="sticky bottom-0 left-0 right-0 pt-1 pb-1 px-5 bg-stone-50/30 border-t border-stone-200">
            <Button className="w-full h-10 rounded-full font-bold bg-primary" onClick={onAddClick}>
              {labels.addToCart}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

const ProductModalV2 = ({ product, variants = [], open, onClose, onAddToCart, isLoading = false }: ProductModalV2Props) => {
  const isMobile = useIsMobile();
  const location = useLocation();
  const navigate = useNavigate();
  const [activeVariant, setActiveVariant] = useState<Product | null>(product);
  const { labels, locale } = useLabels();
  const { data: allProducts } = useProducts();
  const { openVariantPicker } = useCart();

  useEffect(() => { setActiveVariant(product); }, [product]);

  const currentVariants = useMemo(() => {
    const source =
      variants.length > 0
        ? variants
        : product && allProducts && product.product_family
        ? allProducts.filter((p) => p.product_family === product.product_family)
        : product
        ? [product]
        : [];

    return [...source].sort((a, b) => a.created_at.localeCompare(b.created_at));
  }, [variants, product, allProducts]);




  const current =
    activeVariant && currentVariants.some((v) => v.id === activeVariant.id)
      ? activeVariant
      : product;
  const activeVariantIdx = current ? currentVariants.findIndex((v) => v.id === current.id) : 0;
  const isComingSoonProduct = current ? isComingSoon(current) : false;
  const isOutOfStock = current ? !isComingSoonProduct && current.stock === 0 : false;

  useEffect(() => {
    if (!open || !current || !location.pathname.startsWith("/produkt/")) return;

    const nextPath = ROUTES.product(getProductRouteSlug(current));
    if (location.pathname === nextPath) return;

    navigate(
      { pathname: nextPath, search: location.search, hash: location.hash },
      { replace: true, state: location.state },
    );
  }, [open, current, location.pathname, location.search, location.hash, location.state, navigate]);

  useEffect(() => {
    if (!open || currentVariants.length === 0) return;
    const currentIndex = activeVariantIdx >= 0 ? activeVariantIdx : 0;
    const preloadIndexes = [
      currentIndex,
      (currentIndex + 1) % currentVariants.length,
      (currentIndex - 1 + currentVariants.length) % currentVariants.length,
    ];

    Array.from(new Set(preloadIndexes)).forEach((index) => {
      const variant = currentVariants[index];
      if (!variant?.image_url) return;
      preloadOptimizedImage(variant.image_url, {
        width: isMobile ? 900 : 1000,
        height: isMobile ? 900 : 1000,
        quality: 76,
        format: "webp",
        resize: "contain",
      });
    });
  }, [open, currentVariants, activeVariantIdx, isMobile]);

  const handleClose = () => {
    setActiveVariant(product);
    onClose();
  };
  const handleAddClick = () => {
    if (!current || !isSellable(current)) return;
    if (currentVariants.length > 1) {
      // Hand off to the unified Cart modal (Step 1: color picker -> Step 2: added-to-cart confirmation).
      openVariantPicker({
        groupKey: current.product_family || current.id,
        name: localizeProduct(current, locale).name,
        collection: current.collection ?? "",
        
        variants: currentVariants,
      }, current);
      onClose();
      return;
    }
    onAddToCart(current);
    handleClose();
  };

  const titleName = current ? localizeProduct(current, locale).name : "";

  if (isMobile) {
    return (
      <>
        <Drawer open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
          <DrawerContent className="h-[100dvh] max-h-[100dvh] rounded-none p-0">
            <DrawerHeader className="sr-only">
              <DrawerTitle>{titleName}</DrawerTitle>
              <DrawerDescription>{labels.productDetails}</DrawerDescription>
            </DrawerHeader>

            <div className="flex justify-center pt-3 pb-1 cursor-grab">
              <div className="w-10 h-1.5 bg-stone-300 rounded-full" />
            </div>

            <button type="button" onClick={handleClose} aria-label="Close" className="absolute right-4 top-10 z-50 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md border border-stone-200">
              <X className="h-4 w-4" />
            </button>
            <div className="min-h-0 flex-1 overflow-hidden">
              {isLoading || !current ? (
                <div className="p-5 space-y-4 animate-pulse">
                  <div className="h-56 bg-stone-200 rounded-xl" />
                  <div className="h-8 bg-stone-200 rounded w-3/4" />
                </div>
              ) : (
                <ProductModalV2Mobile current={current} variants={currentVariants} isOutOfStock={isOutOfStock} isComingSoonProduct={isComingSoonProduct} onClose={handleClose} onAddClick={handleAddClick} setActiveVariant={setActiveVariant} activeVariantIdx={activeVariantIdx} locale={locale} labels={labels} />
              )}
            </div>
          </DrawerContent>
        </Drawer>
      </>
    );
  }


  return (
    <>
      <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="w-[95vw] max-w-[900px] h-[85vh] max-h-[650px] rounded-2xl p-0 overflow-hidden bg-background">
        <button type="button" onClick={handleClose} aria-label="Close" className="absolute right-3 top-3 z-50 inline-flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 shadow-md border border-stone-200 hover:bg-stone-200 transition-colors">
          <X className="h-4 w-4" />
        </button>
        <div className="min-h-0 h-full overflow-hidden">
          {isLoading || !current ? (
            <div className="flex h-full p-4 animate-pulse">
              <div className="w-[480px] bg-stone-200 rounded-xl" />
              <div className="flex-1 space-y-3 p-4">
                <div className="h-8 bg-stone-200 rounded w-3/4" />
                <div className="h-5 bg-stone-200 rounded w-1/4" />
                <div className="h-10 bg-stone-200 rounded-full" />
              </div>
            </div>
          ) : (
            <ProductModalV2Content current={current} variants={currentVariants} isOutOfStock={isOutOfStock} isComingSoonProduct={isComingSoonProduct} isMobile={isMobile} onClose={handleClose} onAddClick={handleAddClick} setActiveVariant={setActiveVariant} activeVariantIdx={activeVariantIdx} locale={locale} labels={labels} />
          )}
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
};


export default ProductModalV2;
