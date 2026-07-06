import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowRight, CheckCircle2, Minus, Plus, ShoppingBag, ShoppingCart, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import ProductPrice from "@/components/ProductPrice";
import { isComingSoon, isSellable } from "@/lib/productStatus";
import { CartmodalProps } from "@/lib/interface";
import { ROUTES } from "@/lib/urls";
import OptimizedImage from "@/components/ui/OptimizedImage";
import { getColorHex } from "@/lib/colors";
import { openCartDrawer } from "@/hooks/useCartDrawer";
import { useCart } from "@/contexts/CartContext";
import { localizeProduct, type Locale } from "@/lib/productI18n";

const EMPTY_VARIANTS: NonNullable<CartmodalProps["group"]>["variants"] = [];

const AddedToCartModal = ({ open, product, group, initialVariant, onPickVariant, onClose, onNavigate }: CartmodalProps) => {
  const { t, i18n } = useTranslation();
  const { items, updateQuantity, removeFromCart } = useCart();
  const showPicker = !!group && !product;
  const variants = group?.variants ?? EMPTY_VARIANTS;
  const locale = (i18n.language?.toLowerCase().startsWith("en") ? "en" : "no") as Locale;
  const defaultVariant = useMemo(
    () =>
      (initialVariant && variants.some((variant) => variant.id === initialVariant.id) ? initialVariant : null) ??
      variants.find((variant) => {
        const inCartQuantity = items.find((item) => item.product.id === variant.id)?.quantity ?? 0;
        return isSellable(variant) && (variant.stock ?? 0) - inCartQuantity > 0;
      }) ??
      variants.find((variant) => isSellable(variant)) ??
      variants[0] ??
      null,
    [initialVariant, items, variants],
  );
  const [variantQuantities, setVariantQuantities] = useState<Record<string, number>>({});
  const quantity = product ? (items.find((i) => i.product.id === product.id)?.quantity ?? 0) : 0;
  const getRemainingQuantity = (variant: typeof variants[number]) => {
    const inCartQuantity = items.find((item) => item.product.id === variant.id)?.quantity ?? 0;
    if (isComingSoon(variant)) return 0;
    return Math.max(0, (variant.stock ?? 0) - inCartQuantity);
  };
  const selectedVariantTotal = variants.reduce((sum, variant) => {
    const quantityToAdd = Math.min(variantQuantities[variant.id] ?? 0, getRemainingQuantity(variant));
    return sum + quantityToAdd;
  }, 0);
  const selectedVariantCanAdd = selectedVariantTotal > 0;

  useEffect(() => {
    if (!showPicker || !open) {
      setVariantQuantities((current) => (Object.keys(current).length === 0 ? current : {}));
      return;
    }

    setVariantQuantities(() => {
      const next: Record<string, number> = {};
      variants.forEach((variant) => {
        const remaining = getRemainingQuantity(variant);
        next[variant.id] = defaultVariant?.id === variant.id && remaining > 0 ? 1 : 0;
      });
      return next;
    });
  }, [defaultVariant?.id, items, open, showPicker, variants]);

  const updateVariantQuantity = (variant: typeof variants[number], nextQuantity: number) => {
    const maxQuantity = getRemainingQuantity(variant);
    const clamped = Math.min(Math.max(0, Math.floor(Number.isFinite(nextQuantity) ? nextQuantity : 0)), maxQuantity);
    setVariantQuantities((current) => ({ ...current, [variant.id]: clamped }));
  };

  const handleCheckout = () => {
    onClose();
    requestAnimationFrame(() => {
      onNavigate(ROUTES.checkout);
    });
  };

  const handleVariantAction = (action: "continue" | "cart" | "checkout") => {
    const selectedVariants = variants
      .map((variant) => ({
        variant,
        quantity: Math.min(variantQuantities[variant.id] ?? 0, getRemainingQuantity(variant)),
      }))
      .filter(({ quantity }) => quantity > 0);

    if (selectedVariants.length === 0) return;

    let didAddAny = false;
    for (const { variant, quantity } of selectedVariants) {
      const didAdd = onPickVariant?.(variant, quantity) ?? false;
      didAddAny = didAddAny || didAdd;
    }
    if (!didAddAny) return;

    onClose();
    requestAnimationFrame(() => {
      if (action === "cart") openCartDrawer();
      if (action === "checkout") onNavigate(ROUTES.checkout);
    });
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[90dvh] w-[92vw] max-w-[560px] gap-0 overflow-hidden rounded-2xl p-0">
        <DialogHeader className="sr-only">
          <DialogTitle>{showPicker ? t("products.pickColorTitle") : t("addedToCart.title")}</DialogTitle>
          <DialogDescription>
            {showPicker
              ? t("products.pickColorDescription")
              : t("addedToCart.description", { product: product?.name ?? "" })}
          </DialogDescription>
        </DialogHeader>

        {showPicker ? (
          <div className="max-h-[90dvh] overflow-y-auto px-5 pb-5 pt-6 sm:px-7 sm:pb-7">
            <div className="mb-4 text-center">
              <h2 className="text-xl font-black">{t("products.pickColorTitle")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{group!.name}</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {variants.map((variant) => {
                const loc = localizeProduct(variant, locale);
                const comingSoon = isComingSoon(variant);
                const remainingQuantity = getRemainingQuantity(variant);
                const outOfStock = !comingSoon && remainingQuantity <= 0;
                const quantityToAdd = Math.min(variantQuantities[variant.id] ?? 0, remainingQuantity);

                return (
                  <div
                    key={variant.id}
                    className={`rounded-2xl border p-3 transition ${
                      quantityToAdd > 0 ? "border-primary bg-primary/5 shadow-sm ring-2 ring-primary/15" : "border-border"
                    } ${comingSoon || outOfStock ? "opacity-60" : ""}`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border bg-white shadow-sm">
                        <OptimizedImage
                          src={variant.image_url}
                          alt={`${loc.name} - Sanu handmade stuffed animal`}
                          className="h-full w-full object-contain p-1"
                          loading="lazy"
                          width={112}
                          height={112}
                          sizes="56px"
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{loc.name}</p>
                        {variant.color && (
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full border border-border"
                              style={{ backgroundColor: getColorHex(variant.color) }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{variant.color}</span>
                          </p>
                        )}
                        <p className={`mt-1 text-[11px] font-medium ${comingSoon || outOfStock ? "text-orange-600" : "text-muted-foreground"}`}>
                          {comingSoon ? t("products.comingSoon") : outOfStock ? t("products.outOfStock") : t("products.inStock")}
                        </p>
                        <ProductPrice product={variant} className="mt-1 block text-sm font-black" />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-foreground">
                        {t("addedToCart.quantityLabel", {
                          defaultValue: locale === "en" ? "Quantity" : "Antall",
                        })}
                      </span>
                      <div className="flex items-center rounded-full border border-border bg-background p-1 shadow-sm">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-full"
                          onClick={() => updateVariantQuantity(variant, quantityToAdd - 1)}
                          disabled={quantityToAdd <= 0}
                          aria-label="-"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </Button>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          min={0}
                          max={remainingQuantity}
                          value={quantityToAdd}
                          onChange={(e) => {
                            const value = parseInt(e.target.value);
                            updateVariantQuantity(variant, isNaN(value) ? 0 : value);
                          }}
                          disabled={comingSoon || outOfStock}
                          className="h-8 w-10 border-0 bg-transparent text-center text-sm font-bold focus:outline-none focus:ring-0 disabled:opacity-60 sm:w-12"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-full"
                          onClick={() => updateVariantQuantity(variant, quantityToAdd + 1)}
                          disabled={comingSoon || outOfStock || quantityToAdd >= remainingQuantity}
                          aria-label="+"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-2 pt-5">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="outline"
                  className="flex-1 rounded-full py-5 font-semibold"
                  onClick={() => handleVariantAction("continue")}
                  disabled={!selectedVariantCanAdd}
                >
                  <ShoppingBag className="mr-2 h-4 w-4" /> {t("addedToCart.continue")}
                </Button>
                <Button
                  variant="secondary"
                  className="flex-1 rounded-full py-5 font-semibold"
                  onClick={() => handleVariantAction("cart")}
                  disabled={!selectedVariantCanAdd}
                >
                  <ShoppingCart className="mr-2 h-4 w-4" /> {t("addedToCart.viewCart")}
                </Button>
              </div>
              <Button
                className="w-full rounded-full py-5 font-bold"
                onClick={() => handleVariantAction("checkout")}
                disabled={!selectedVariantCanAdd}
              >
                {t("addedToCart.checkout")} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center gap-4 px-6 pb-2 pt-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                <CheckCircle2 className="h-8 w-8 text-primary" strokeWidth={2.5} />
              </div>
              <div>
                <h2 className="text-xl font-black">{t("addedToCart.heading")}</h2>
                {product && <p className="mt-1 text-sm text-muted-foreground">{product.name}</p>}
              </div>
            </div>

            {product && (
              <div className="mx-6 mt-4 flex items-center gap-3 rounded-xl border border-border/60 bg-muted/40 p-3">
                <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-lg bg-background">
                  <OptimizedImage
                    src={product.image_url}
                    alt={product.name}
                    className="h-full w-full object-cover"
                    loading="eager"
                    width={112}
                    height={112}
                    sizes="112px"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{product.name}</p>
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
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() =>
                        quantity <= 1 ? removeFromCart(product.id) : updateQuantity(product.id, quantity - 1)
                      }
                      aria-label="-"
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <input
                      type="number"
                      min={0}
                      max={product.stock}
                      value={quantity}
                      onChange={(e) => {
                        const value = parseInt(e.target.value);
                        if (isNaN(value) || value <= 0) {
                          removeFromCart(product.id);
                        } else {
                          updateQuantity(product.id, Math.min(value, product.stock));
                        }
                      }}
                      className="h-6 w-12 rounded-md border border-input bg-background text-center text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => updateQuantity(product.id, quantity + 1)}
                      disabled={quantity >= product.stock}
                      aria-label="+"
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-destructive"
                      onClick={() => removeFromCart(product.id)}
                      aria-label="remove"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                <ProductPrice product={product} quantity={quantity} className="whitespace-nowrap text-sm font-bold" />
              </div>
            )}

            <div className="flex flex-col gap-2 p-6 pt-5">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button variant="outline" className="flex-1 rounded-full py-5 font-semibold" onClick={onClose}>
                  <ShoppingBag className="mr-2 h-4 w-4" /> {t("addedToCart.continue")}
                </Button>
                <Button
                  variant="secondary"
                  className="flex-1 rounded-full py-5 font-semibold"
                  onClick={() => {
                    onClose();
                    requestAnimationFrame(() => openCartDrawer());
                  }}
                >
                  <ShoppingCart className="mr-2 h-4 w-4" /> {t("addedToCart.viewCart")}
                </Button>
              </div>
              <Button className="w-full rounded-full py-5 font-bold" onClick={handleCheckout}>
                {t("addedToCart.checkout")} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AddedToCartModal;
