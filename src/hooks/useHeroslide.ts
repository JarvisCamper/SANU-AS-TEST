import { useTranslation } from "react-i18next";
import { getProductPrice } from "@/lib/pricing";
import { useProducts, groupProducts } from "@/hooks/useProducts";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { Slide } from "@/lib/interface";
import { isSellable } from "@/lib/productStatus";

export function useHeroSlides(): Slide[] {
  const { t } = useTranslation();
  const { data: products } = useProducts();
  const { data: settings } = useSiteSettings();

  const ankleSlide: Slide = {
    id: "ankle-biter",
    name: t("hero.ankleTitle", { defaultValue: "Ankle Biter" }),
    description: t("hero.ankleDescription", { defaultValue: "" }),
    price: null,
    image_url: "/images/heroImages/ankle-biter.webp",
  };

  const groups = products ? groupProducts(products) : [];
  const inStock = groups.filter((g) => g.variants.some((v) => isSellable(v)));

  const configuredFeatured = settings?.featured_product_id
    ? products?.find(
        (p) => p.id === settings.featured_product_id && isSellable(p),
      )
    : null;

  const featuredVariant = configuredFeatured ?? inStock[0]?.variants[0] ?? null;

  const productSlide: Slide | null = featuredVariant
    ? {
        id: featuredVariant.id,
        name: featuredVariant.name,
        description: featuredVariant.description ?? "",
        price: getProductPrice(featuredVariant),
        image_url: featuredVariant.image_url,
        product: featuredVariant,
      }
    : null;

  return [ankleSlide, ...(productSlide ? [productSlide] : [])];
}
