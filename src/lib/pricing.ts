import type { Product } from "@/lib/types";

type DiscountableProduct = Pick<Product, "price"> & {
  discount_percent?: number | null;
};

export const getDiscountPercent = (product: DiscountableProduct) => {
  const percent = Number(product.discount_percent ?? 0);
  if (!Number.isFinite(percent)) return 0;
  return Math.min(100, Math.max(0, Math.round(percent)));
};

export const roundSalePriceToEndingNine = (salePrice: number, originalPrice?: number) => {
  if (!Number.isFinite(salePrice) || salePrice <= 0) return 0;

  const roundedUp = Math.ceil((salePrice + 1) / 10) * 10 - 1;

  if (Number.isFinite(originalPrice) && roundedUp >= Number(originalPrice)) {
    return Math.max(0, Math.ceil(Number(originalPrice) / 10) * 10 - 11);
  }

  return Math.max(0, roundedUp);
};

export const getProductPrice = (product: DiscountableProduct) => {
  const discountPercent = getDiscountPercent(product);
  if (discountPercent <= 0) return product.price;
  const salePrice = product.price * (1 - discountPercent / 100);
  return roundSalePriceToEndingNine(salePrice, product.price);
};

export const isProductDiscounted = (product: DiscountableProduct) =>
  getDiscountPercent(product) > 0 && getProductPrice(product) < product.price;
