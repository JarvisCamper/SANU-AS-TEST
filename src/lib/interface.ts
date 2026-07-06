import { Product } from "./types";
import type { FormEvent, ReactNode } from "react";

//hooks/useProducts
export interface ProductGroup {
  groupKey: string;
  name: string;
  collection: string;
  variants: Product[];
}

//add cart model
export interface CartmodalProps {
  open: boolean;
  product: Product | null;
  group?: ProductGroup | null;
  initialVariant?: Product | null;
  onPickVariant?: (variant: Product, quantity: number) => boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}


//components/cartDrawer
export interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;

}

//footer.tsx
export interface FooterProps {
  email: string;
  submitting: boolean;
  onEmailChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  onNavigate: (path: string) => void;
  onScrollTo?: (sectionId: string) => void;
}

//Product gridProps
interface CollectionSection {
  collection: string;
  label: string;
  icon?: string;
  groups: ProductGroup[];
}

export interface ProductGridProps {
  id: string;
  collections: CollectionSection[];
  onAddToCart: (product: Product) => void;
  onViewDetails: (product: Product) => void;
  previewCount?: number;
  showSeeAll?: boolean;
}

//Header Props
export interface HeaderProps {
  cartItemCount: number;
  onCartClick: () => void;
  onNavigate?: (path: string) => void;
}

//hero props
export interface HeroProps {
  id?: string;
  onViewDetails?: (p: Product) => void;
  onViewAll?: () => void;
  noBg?: boolean;
}
export interface Slide {
  id: string | number;
  name: string;
  description: string;
  price: string | number | null; // null = hide the price pill
  image_url: string;
  product?: Product; // only present for real product slides
}
