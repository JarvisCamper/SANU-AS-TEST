//reafctored

import { Minus, Plus, Trash2, ShoppingBag, Truck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import ProductPrice from "@/components/ProductPrice";
import { useCart } from "@/contexts/CartContext";
import { Separator } from "@/components/ui/separator";
import { CartDrawerProps } from "@/lib/interface";
import OptimizedImage from "@/components/ui/OptimizedImage";
import { getColorHex } from "@/lib/colors";
import { isComingSoon } from "@/lib/productStatus";

const FREE_SHIPPING_THRESHOLD = 3;

const CartDrawer = ({ open, onClose, onNavigate}: CartDrawerProps) => {
  const { items, removeFromCart, updateQuantity, refreshCartProducts, totalPrice, totalItems } = useCart();
  const { t } = useTranslation();
  const hasUnavailableItems = items.some(({ product, quantity }) => isComingSoon(product) || (product.stock ?? 0) <= 0 || quantity > product.stock);
  const qualifiesForFreeShipping = totalItems >= FREE_SHIPPING_THRESHOLD;

  useEffect(() => {
    if (!open) return;

    void refreshCartProducts();
    const interval = window.setInterval(() => {
      void refreshCartProducts();
    }, 3000);

    return () => window.clearInterval(interval);
  }, [open, refreshCartProducts]);

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="text-xl font-black">{t("cart.title")}</SheetTitle>
          <SheetDescription>
            {totalItems === 0 ? t("cart.empty") : t("cart.items", { count: totalItems })}
          </SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-muted-foreground">
            <ShoppingBag className="h-16 w-16 opacity-30" />
            <p className="text-lg font-semibold">{t("cart.emptyHeading")}</p>
            <p className="text-sm">{t("cart.emptyBody")}</p>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto py-4">
              {items.map(({ product, quantity }) => (
                <div key={product.id} className="mb-4 flex items-center gap-4">
                  <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl bg-muted">
                    <OptimizedImage
                      src={product.image_url}
                      alt={product.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      width={128}
                      height={128}
                      sizes="64px"
                    />
                  </div>
                  <div className="flex-1">
                    <p className="font-bold">{product.name}</p>
                    {product.color && (
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-border"
                          style={{ backgroundColor: getColorHex(product.color) }}
                          aria-hidden="true"
                        />
                        {product.color}
                      </p>
                    )}
                    <ProductPrice product={product} className="text-sm" saleClassName="font-bold" />
                    {(isComingSoon(product) || (product.stock ?? 0) <= 0) && (
                      <p className="mt-1 text-sm font-semibold text-destructive">{isComingSoon(product) ? t("products.comingSoon") : t("cart.itemSoldOut")}</p>
                    )}
                    <div className="mt-1 flex items-center gap-2">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateQuantity(product.id, quantity - 1)} disabled={quantity <= 1}>
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="min-w-[20px] text-center text-sm font-semibold">{quantity}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateQuantity(product.id, quantity + 1)} disabled={isComingSoon(product) || quantity >= product.stock}>
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  <div className="text-right">
                    <ProductPrice product={product} quantity={quantity} className="font-bold" />
                    <Button variant="ghost" size="icon" className="mt-1 h-7 w-7 text-destructive" onClick={() => removeFromCart(product.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t pt-4">
              <Separator className="mb-4" />
              <div className="flex items-center justify-between text-lg font-black">
                <span>{t("cart.total")}</span>
                <span>{totalPrice} kr</span>
              </div>
              {hasUnavailableItems && (
                <p className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
                  {t("cart.unavailableCheckout")}
                </p>
              )}
              <Button className="mt-4 w-full rounded-full bg-primary py-6 text-lg font-bold text-primary-foreground hover:bg-primary/90" onClick={() => { onClose(); onNavigate("/checkout"); }} disabled={hasUnavailableItems}>
                {hasUnavailableItems ? t("cart.checkoutDisabled") : t("cart.checkout")}
              </Button>
              {qualifiesForFreeShipping && (
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">{t("cart.freeShipping")} <Truck className="h-3.5 w-3.5" aria-hidden="true" /></span>
                </p>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default CartDrawer;
