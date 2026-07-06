import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CartItem } from "@/contexts/CartContext";
import { useCart } from "@/contexts/CartContext";
import OptimizedImage from "@/components/ui/OptimizedImage";
import ProductPrice from "@/components/ProductPrice";
import { getColorHex } from "@/lib/colors";

interface Props {
  items: CartItem[];
  subtotal: number;
  discountAmount: number;
  promoCode: string | null;
  giftFee: number;
  shippingFee?: number;
  total: number;
  submitting: boolean;
  onSubmit?: () => void;
  showButton?: boolean;
  compact?: boolean;
  submitLabel?: string;
  editable?: boolean;
}

const OrderSummary = ({
  items,
  subtotal,
  discountAmount,
  promoCode,
  giftFee,
  shippingFee = 0,
  total,
  submitting,
  onSubmit,
  showButton = true,
  compact = false,
  submitLabel,
  editable = true,
}: Props) => {
  const { t } = useTranslation();
  const { updateQuantity, removeFromCart } = useCart();
  const hasDiscount = discountAmount > 0;

  return (
    <div className="space-y-4">
      {!compact && (
        <>
          <div className="space-y-3">
            {items.map(({ product, quantity }) => (
              <div key={product.id} className="flex items-center gap-3">
                <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
                  <OptimizedImage
                    src={product.image_url}
                    alt={product.name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    width={96}
                    height={96}
                    sizes="48px"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate">{product.name}</p>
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
                  {editable ? (
                    <div className="mt-1 flex items-center gap-1.5">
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
                          const v = parseInt(e.target.value);
                          if (isNaN(v) || v <= 0) {
                            removeFromCart(product.id);
                          } else {
                            updateQuantity(product.id, Math.min(v, product.stock));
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
                  ) : (
                    <p className="text-xs text-muted-foreground">{t("summary.quantity", { count: quantity })}</p>
                  )}
                </div>
                <ProductPrice product={product} quantity={quantity} className="text-sm font-bold whitespace-nowrap" />
              </div>
            ))}
          </div>
          <Separator />
        </>
      )}

      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">{t("summary.subtotal")}</span>
          <span className={hasDiscount ? "line-through text-muted-foreground" : ""}>{subtotal} kr</span>
        </div>

        {hasDiscount && (
          <div className="flex justify-between text-sm text-primary font-semibold">
            <span>{t("summary.discount")} {promoCode && `(${promoCode})`}</span>
            <span>–{discountAmount} kr</span>
          </div>
        )}

        {giftFee > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">{t("summary.giftWrap")}</span>
            <span>+{giftFee} kr</span>
          </div>
        )}

        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">{t("summary.shipping")}</span>
          {shippingFee > 0 ? (
            <span>+{shippingFee} kr</span>
          ) : (
            <span className="text-primary font-semibold">{t("summary.free")}</span>
          )}
        </div>
      </div>

      <Separator />

      <div className="flex justify-between items-baseline">
        <span className="text-base font-black">{t("summary.total")}</span>
        <div className="text-right">
          {hasDiscount && <p className="text-xs text-muted-foreground line-through">{subtotal + giftFee + shippingFee} kr</p>}
          <p className="text-xl font-black">{total} kr</p>
        </div>
      </div>

      {showButton && (
        <>
          <Button
            type={onSubmit ? "button" : "submit"}
            onClick={onSubmit}
            disabled={submitting}
            className="w-full rounded-full py-6 text-base font-bold"
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> {t("checkout.processing")}
              </>
            ) : (
              submitLabel ?? t("checkout.payNow")
            )}
          </Button>
          <p className="text-center text-xs text-muted-foreground">{t("checkout.termsNote")}</p>
        </>
      )}
    </div>
  );
};

export default OrderSummary;
