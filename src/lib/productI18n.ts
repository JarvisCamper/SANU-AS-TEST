import type { Product } from "@/lib/types";

export type Locale = "no" | "en";

export const localizeProduct = (product: Product, locale: Locale) => {
  const useEn = locale === "en";
  return {
    name: (useEn && product.name_en?.trim()) || product.name,
    tagline: (useEn && product.tagline_en?.trim()) || product.tagline,
    description: (useEn && product.description_en?.trim()) || product.description,
    long_description:
      (useEn && product.long_description_en?.trim()) || product.long_description,
    dimensions: (useEn && product.dimensions_en?.trim()) || product.dimensions,
    care_instructions:
      useEn && product.care_instructions_en?.length
        ? product.care_instructions_en
        : product.care_instructions,
  };
};
