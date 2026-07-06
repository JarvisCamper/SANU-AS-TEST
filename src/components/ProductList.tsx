import { useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Sparkles, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Product } from "@/lib/types";
import OptimizedImage from "@/components/ui/OptimizedImage";
import ProductPrice from "@/components/ProductPrice";
import { isComingSoon, isSellable } from "@/lib/productStatus";

type Props = {
  products: Product[];
  isLoading?: boolean;
  onViewDetails: (p: Product) => void;
  onAddToCart?: (p: Product) => void;
};

/* ------------------------------------------------------------------ */
/*  Stock badge helpers                                               */
/* ------------------------------------------------------------------ */
function getStockInfo(product: Product, t: (key: string) => string) {
  if (isComingSoon(product)) {
    return { label: t("products.comingSoon"), tone: "comingSoon" as const };
  }
  const stock = product.stock ?? 0;
  if (stock === 0) {
    return { label: t("products.outOfStock"), tone: "soldout" as const };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/*  Refined ProductList                                               */
/* ------------------------------------------------------------------ */
export default function ProductList({
  products,
  isLoading = false,
  onViewDetails,
  onAddToCart,
}: Props) {
  const { t } = useTranslation();

  /* ── Skeleton loading state ───────────────────────────────────── */
  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-6">
        <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6 md:gap-8">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="aspect-square rounded-2xl bg-stone-200/60 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  /* ── Empty state ──────────────────────────────────────────────── */
  if (!products || products.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-stone-100 mb-6">
          <Sparkles className="w-8 h-8 text-stone-400" />
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold text-stone-800 mb-3">
          {t("productsPage.emptyTitle")}
        </h2>
        <p className="text-base sm:text-lg text-stone-500">
          {t("productsPage.emptyBody")}
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-6">
      <AnimatePresence>
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: 0.06 } },
          }}
          className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6 md:gap-8"
        >
          {products.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              index={idx}
              onViewDetails={onViewDetails}
              onAddToCart={onAddToCart}
            />
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  ProductCard                                                       */
/* ------------------------------------------------------------------ */
function ProductCard({
  product,
  index,
  onViewDetails,
  onAddToCart,
}: {
  product: Product;
  index: number;
  onViewDetails: (p: Product) => void;
  onAddToCart?: (p: Product) => void;
}) {
  const { t, i18n } = useTranslation();
  const stockInfo = useMemo(
    () => getStockInfo(product, t),
    [product, t]
  );

  const locale = i18n.language?.toLowerCase().startsWith("en") ? "en" : "no";
  const displayName = (locale === "en" && product.name_en?.trim()) || product.name;
  const displayDesc = (locale === "en" && product.description_en?.trim()) || product.description;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.4, delay: index * 0.06 }}
    >
      <Card
        className="group relative cursor-pointer overflow-hidden border-border/50 transition-all duration-300 hover:shadow-xl hover:-translate-y-0.5 h-full flex flex-col"
        onClick={() => onViewDetails(product)}
      >
        <div className="relative aspect-square overflow-hidden bg-muted">
          {product.image_url ? (
            <OptimizedImage
              src={product.image_url}
              alt={`${displayName} – Sanu håndlaget kosedyr`}
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              loading="lazy"
              width={600}
              height={600}
              sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sm text-muted-foreground">
              {t("no_image")}
            </div>
          )}

          {stockInfo && (
            <Badge className="absolute left-2 top-2 sm:left-3 sm:top-3 z-10 border border-orange-400 sm:border-2 bg-orange-50 px-2 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-sm font-bold text-orange-600 shadow-md dark:bg-orange-950/80 dark:text-orange-400 dark:border-orange-600">
              {stockInfo.label}
            </Badge>
          )}

          {product.is_bestseller && isSellable(product) && (
            <Badge className="absolute right-3 top-3 bg-accent text-accent-foreground shadow z-10">
              {t("products.bestseller")}
            </Badge>
          )}
        </div>

        <CardContent className="p-4 sm:p-5 flex flex-col flex-1 gap-2">
          <h3 className="text-xs sm:text-base font-bold leading-tight line-clamp-2">
            {displayName}
          </h3>
          <p className="text-[10px] sm:text-xs text-muted-foreground line-clamp-1">
            {displayDesc}
          </p>
          <div className="mt-auto flex flex-col md:flex-row items-center gap-2 pt-3">
            <ProductPrice product={product} className="whitespace-nowrap text-base sm:text-lg font-black" />

            <div className="md:ml-auto">
            {isSellable(product) ? (
              <Button
                size="sm"
                className="h-8 sm:h-9 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 text-[10px] sm:text-xs px-3 sm:px-5"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddToCart?.(product);
                }}
              >
                <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-0.5 sm:mr-1" />
                <span className="font-bold">{t("products.addToCart")}</span>
              </Button>
            ) : isComingSoon(product) ? (
              <Button
                size="sm"
                variant="outline"
                disabled
                className="h-8 sm:h-9 rounded-full border-2 border-orange-400 text-orange-600 font-bold text-[10px] sm:text-xs px-3 sm:px-5"
              >
                {t("products.comingSoon")}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="h-8 sm:h-9 rounded-full border-2 border-orange-400 text-orange-600 font-bold hover:bg-orange-50 dark:text-orange-400 dark:hover:bg-orange-950/40 text-[10px] sm:text-xs px-3 sm:px-5"
                onClick={(e) => {
                  e.stopPropagation();
                  onViewDetails(product);
                }}
              >
                {t("products.waitlist")}
              </Button>
            )}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
