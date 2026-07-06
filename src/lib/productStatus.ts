import type { Product } from "@/lib/types";

export type ProductPublicStatus = "available" | "coming_soon";

export const PRODUCT_PUBLIC_STATUS: ProductPublicStatus[] = ["available", "coming_soon"];

type ProductStatusLike = { public_status?: string | null };

export const getProductPublicStatus = (product: ProductStatusLike): ProductPublicStatus =>
  product.public_status === "coming_soon" ? "coming_soon" : "available";

export const isComingSoon = (product: ProductStatusLike) =>
  getProductPublicStatus(product) === "coming_soon";

export const isSellable = (product: ProductStatusLike & Pick<Product, "stock">) =>
  !isComingSoon(product) && (product.stock ?? 0) > 0;
