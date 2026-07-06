import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import AddedToCartModal from "@/components/AddedToCartModal";
import { Product } from "@/lib/types";
import { getProductPrice } from "@/lib/pricing";
import type { ProductGroup } from "@/lib/interface";
import { useNavigate } from "react-router-dom";
import { useCartSync } from "@/hooks/useCartSync";
import { AUTH_SIGNOUT_EVENT } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { isComingSoon, isSellable } from "@/lib/productStatus";
export interface CartItem {
  product: Product;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (product: Product) => void;
  openVariantPicker: (group: ProductGroup, initialVariant?: Product) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  refreshCartProducts: () => Promise<void>;
  totalItems: number;
  totalPrice: number;
  isHydrated: boolean;
}


const CartContext = createContext<CartContextType | undefined>(undefined);
const STORAGE_KEY = "sanu-cart";

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
};

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [items, setItems] = useState<CartItem[]>([]);
  const itemsRef = useRef<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [lastAdded, setLastAdded] = useState<Product | null>(null);
  const [pendingGroup, setPendingGroup] = useState<ProductGroup | null>(null);
  const [pendingInitialVariant, setPendingInitialVariant] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const { t } = useTranslation();
  const navigate = useNavigate();

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Hydrate from localStorage after mount to avoid SSR/hydration mismatch
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setItems(JSON.parse(stored));
    } catch {
      // ignore
    }
    setIsHydrated(true);
  }, []);

  // Reset cart immediately on sign-out so a quick account switch can't leak
  // the previous user's items into the next user's account.
  useEffect(() => {
    const handler = () => setItems([]);
    window.addEventListener(AUTH_SIGNOUT_EVENT, handler);
    return () => window.removeEventListener(AUTH_SIGNOUT_EVENT, handler);
  }, []);

  const persistItems = useCallback((newItems: CartItem[]) => {
    setItems(newItems);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newItems));
  }, []);

  const refreshCartProducts = useCallback(async () => {
    if (!isHydrated || itemsRef.current.length === 0) return;

    const productIds = Array.from(new Set(itemsRef.current.map((item) => item.product.id)));
    const { data, error } = await supabase.from("products").select("*").in("id", productIds);
    if (error) return;

    const latestById = new Map((data ?? []).map((product) => [product.id, product as Product]));
    let nextForStorage: CartItem[] | null = null;

    setItems((prev) => {
      if (prev.length === 0) return prev;

      let changed = false;
      const nextItems = prev.map((item) => {
        const latest = latestById.get(item.product.id);
        const nextProduct = latest ?? { ...item.product, stock: 0 };
        const productChanged =
          !latest ||
          nextProduct.price !== item.product.price ||
          nextProduct.discount_percent !== item.product.discount_percent ||
          nextProduct.stock !== item.product.stock ||
          nextProduct.public_status !== item.product.public_status ||
          nextProduct.name !== item.product.name ||
          nextProduct.color !== item.product.color ||
          nextProduct.image_url !== item.product.image_url;

        if (productChanged) changed = true;
        return productChanged ? { ...item, product: nextProduct } : item;
      });

      if (!changed) return prev;
      nextForStorage = nextItems;
      return nextItems;
    });

    if (nextForStorage) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextForStorage));
    }
  }, [isHydrated]);

  const productIdsKey = items.map((item) => item.product.id).sort().join("|");

  useEffect(() => {
    void refreshCartProducts();
  }, [productIdsKey, refreshCartProducts]);

  useEffect(() => {
    if (!isHydrated) return;

    const handleRefresh = () => {
      void refreshCartProducts();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") handleRefresh();
    };

    window.addEventListener("sanu-products-updated", handleRefresh);
    window.addEventListener("focus", handleRefresh);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const channel = supabase
      .channel("cart-products-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "products" }, handleRefresh)
      .subscribe();

    return () => {
      window.removeEventListener("sanu-products-updated", handleRefresh);
      window.removeEventListener("focus", handleRefresh);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      supabase.removeChannel(channel);
    };
  }, [isHydrated, refreshCartProducts]);

  const addProductToCart = useCallback(
    (product: Product, showConfirmation = true, quantity = 1) => {
      if (isComingSoon(product)) {
        toast.error(t("products.comingSoon"));
        return false;
      }

      if (!isSellable(product)) {
        toast.error(t("products.outOfStockWithProduct", { product: product.name }));
        return false;
      }

      const requestedQuantity = Math.max(1, Math.floor(Number.isFinite(quantity) ? quantity : 1));
      const existing = itemsRef.current.find((i) => i.product.id === product.id);
      const currentQty = existing ? existing.quantity : 0;

      if (currentQty + requestedQuantity > product.stock) {
        toast.error(t("products.stockOnlyWithProduct", { count: product.stock, product: product.name }));
        return false;
      }

      const next = existing
        ? itemsRef.current.map((i) =>
            i.product.id === product.id ? { ...i, quantity: i.quantity + requestedQuantity } : i,
          )
        : [...itemsRef.current, { product, quantity: requestedQuantity }];

      itemsRef.current = next;
      setItems(next);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));

      if (showConfirmation) {
        setLastAdded(product);
        setPendingGroup(null);
        setModalOpen(true);
      }
      return true;
    },
    [t],
  );

  const addToCart = useCallback(
    (product: Product) => {
      addProductToCart(product);
    },
    [addProductToCart],
  );

  const openVariantPicker = useCallback((group: ProductGroup, initialVariant?: Product) => {
    if (!group || group.variants.length === 0) return;
    if (group.variants.length === 1) {
      // Defensive: should not happen, but fall back to direct add.
      return;
    }
    setLastAdded(null);
    setPendingGroup(group);
    setPendingInitialVariant(initialVariant ?? null);
    setModalOpen(true);
  }, []);

  const handleModalClose = useCallback(() => {
    setModalOpen(false);
    setPendingGroup(null);
    setPendingInitialVariant(null);
  }, []);


  const removeFromCart = useCallback((productId: string) => {
    setItems((prev) => {
      const next = prev.filter((i) => i.product.id !== productId);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      if (quantity < 1) return;
      setItems((prev) => {
        const item = prev.find((i) => i.product.id === productId);
        if (item && quantity > item.product.stock) {
          toast.error(t("products.stockOnlyWithProduct", { count: item.product.stock, product: item.product.name }));
          return prev;
        }
        const next = prev.map((i) => (i.product.id === productId ? { ...i, quantity } : i));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    },
    [t],
  );

  const clearCart = useCallback(() => persistItems([]), [persistItems]);

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalPrice = items.reduce((sum, i) => sum + getProductPrice(i.product) * i.quantity, 0);

  // Sync cart with `user_carts` when a user is logged in. No-op for guests.
  useCartSync({ items, setItems });

  return (
    <CartContext.Provider
      value={{ items, addToCart, openVariantPicker, removeFromCart, updateQuantity, clearCart, refreshCartProducts, totalItems, totalPrice, isHydrated }}
    >
      {children}
      <AddedToCartModal
        open={modalOpen}
        product={lastAdded}
        group={pendingGroup}
        initialVariant={pendingInitialVariant}
        onPickVariant={(variant, quantity) => {
          return addProductToCart(variant, false, quantity);
        }}
        onClose={handleModalClose}
        onNavigate={navigate}
      />
    </CartContext.Provider>
  );
};

