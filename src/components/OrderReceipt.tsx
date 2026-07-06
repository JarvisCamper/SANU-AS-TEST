import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Printer, Gift } from "lucide-react";
import { useTranslation } from "react-i18next";

interface OrderItem {
  id: string;
  product_id: string | null;
  quantity: number;
  price: number;
  product_name?: string | null;
  products: { name: string } | null;
}

type PickupLocation = {
  name?: string | null;
  address?: string | null;
  postal_code?: string | null;
  city?: string | null;
  country?: string | null;
  opening_hours?: string | null;
};

interface Order {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_address: string;
  customer_zip: string;
  customer_city: string;
  shipping_name: string | null;
  shipping_address: string | null;
  shipping_zip: string | null;
  shipping_city: string | null;
  delivery_method?: string;
  pickup_location?: PickupLocation | null;
  billing_same_as_shipping?: boolean;
  billing_name?: string | null;
  billing_address?: string | null;
  billing_zip?: string | null;
  billing_city?: string | null;
  billing_phone?: string | null;
  total: number;
  promo_code?: string | null;
  discount_amount?: number;
  status: string;
  created_at: string;
  stripe_session_id: string | null;
  order_number?: string | null;
  sale_number: number | null;
  is_gift?: boolean;
  gift_message?: string | null;
  gift_fee?: number;
  order_items: OrderItem[];
}

const COMPANY = {
  name: "Sanu AS",
  orgNr: "936 706 525",
  address: "Geitmyrsveien 73D, 0455 Oslo, Norway",
};

const formatPostalLine = (zip?: string | null, city?: string | null) => `${zip || ""} ${city || ""}`.trim();

const getPickupLocationLines = (order: Order, fallbackLabel: string) => {
  const pickup = order.pickup_location;
  if (!pickup) return [fallbackLabel];

  return [
    pickup.name,
    pickup.address,
    formatPostalLine(pickup.postal_code, pickup.city),
    pickup.country,
    pickup.opening_hours ? `Opening hours: ${pickup.opening_hours}` : "",
  ].filter(Boolean) as string[];
};
const getDeliveryAddress = (order: Order, pickupLabel: string) => {
  if (order.delivery_method === "pickup") {
    return getPickupLocationLines(order, pickupLabel);
  }

  return [
    order.shipping_name || order.customer_name,
    order.shipping_address || order.customer_address,
    formatPostalLine(order.shipping_zip || order.customer_zip, order.shipping_city || order.customer_city),
  ].filter(Boolean);
};

const getBillingAddress = (order: Order, pickupLabel: string, phoneLabel: string) => {
  if (order.billing_same_as_shipping !== false) {
    return getDeliveryAddress(order, pickupLabel);
  }

  return [
    order.billing_name,
    order.billing_address,
    formatPostalLine(order.billing_zip, order.billing_city),
    order.billing_phone ? `${phoneLabel} ${order.billing_phone}` : "",
  ].filter(Boolean);
};

const OrderReceipt = ({ order }: { order: Order }) => {
  const { t } = useTranslation();
  const handlePrint = () => window.print();
  const giftFee = order.gift_fee ?? 0;
  const subtotal = order.order_items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discountAmount = order.discount_amount ?? 0;
  const shippingFee = Math.max(order.total - (subtotal - discountAmount + giftFee), 0);
  const vatInclusiveTotal = subtotal - discountAmount + giftFee + shippingFee;
  const subtotalExclVat = vatInclusiveTotal.toFixed(2);
  const vatAmount = "0.00";
  const deliveryAddress = getDeliveryAddress(order, t("admin.receipt.pickup"));
  const billingAddress = getBillingAddress(order, t("admin.receipt.pickup"), t("admin.receipt.phone"));

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex justify-end print:hidden">
        <Button onClick={handlePrint} variant="outline">
          <Printer className="mr-2 h-4 w-4" /> {t("admin.receipt.print")}
        </Button>
      </div>

      <div className="rounded-lg border bg-card p-8 print:border-none print:p-0 print:shadow-none">
        {/* Header */}
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-2xl font-black">{t("admin.receipt.title")}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {t("admin.receipt.saleNumber")} {order.sale_number ? `SALG-${order.sale_number}` : "SALG-UNASSIGNED"}
            </p>
          </div>
          <div className="text-right text-sm">
            <p className="font-bold">{COMPANY.name}</p>
            <p className="text-muted-foreground">{t("admin.receipt.orgNumber")} {COMPANY.orgNr}</p>
            {COMPANY.address && <p className="text-muted-foreground">{COMPANY.address}</p>}
          </div>
        </div>

        <Separator className="mb-6" />

        {/* Date & Customer */}
        <div className="grid grid-cols-2 gap-6 mb-6 text-sm">
          <div>
            <p className="font-bold mb-1">{t("admin.receipt.saleDate")}</p>
            <p>{new Date(order.created_at).toLocaleDateString("nb-NO", {
              year: "numeric", month: "long", day: "numeric"
            })}</p>
          </div>
          <div>
            <p className="font-bold mb-1">{t("admin.receipt.customer")}</p>
            <p>{order.customer_name}</p>
            <p className="text-muted-foreground">{order.customer_email}</p>
            <p className="text-muted-foreground">{order.customer_address}</p>
            <p className="text-muted-foreground">{order.customer_zip} {order.customer_city}</p>
          </div>
          <div>
            <p className="font-bold mb-1">{t("admin.receipt.deliveryAddress")}</p>
            {deliveryAddress.map((line) => (
              <p key={line} className="text-muted-foreground">{line}</p>
            ))}
          </div>
          <div>
            <p className="font-bold mb-1">{t("admin.receipt.billingAddress")}</p>
            {billingAddress.map((line) => (
              <p key={line} className="text-muted-foreground">{line}</p>
            ))}
          </div>
        </div>

        {/* Gift section */}
        {order.is_gift && (
          <>
            <Separator className="mb-6" />
            <div className="mb-6 rounded-lg border border-primary/30 bg-primary/5 p-4">
              <div className="flex items-center gap-2 mb-2">
                <Gift className="h-4 w-4 text-primary" />
                <p className="font-bold text-sm">{t("admin.receipt.giftOrder")}</p>
                {giftFee > 0 && (
                  <span className="text-xs text-muted-foreground">· {t("admin.receipt.giftWrap")} {giftFee} kr</span>
                )}
              </div>
              {order.gift_message ? (
                <div className="text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">{t("admin.receipt.giftMessage")}</p>
                  <p className="italic whitespace-pre-wrap leading-relaxed">"{order.gift_message}"</p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground italic">{t("admin.receipt.noGiftMessage")}</p>
              )}
            </div>
          </>
        )}

        <Separator className="mb-6" />

        {/* Items */}
        <table className="w-full text-sm mb-6">
          <thead>
            <tr className="border-b text-left">
              <th className="pb-2 font-bold">{t("admin.receipt.item")}</th>
              <th className="pb-2 font-bold text-center">{t("admin.receipt.quantity")}</th>
              <th className="pb-2 font-bold text-right">{t("admin.receipt.price")}</th>
              <th className="pb-2 font-bold text-right">{t("admin.receipt.sum")}</th>
            </tr>
          </thead>
          <tbody>
            {order.order_items.map((item) => (
              <tr key={item.id} className="border-b last:border-0">
                <td className="py-2">{item.products?.name || item.product_name || item.product_id?.slice(0, 8)}</td>
                <td className="py-2 text-center">{item.quantity}</td>
                <td className="py-2 text-right">{item.price} kr</td>
                <td className="py-2 text-right">{item.price * item.quantity} kr</td>
              </tr>
            ))}
            {giftFee > 0 && (
              <tr className="border-b last:border-0">
                <td className="py-2">{t("admin.receipt.giftWrap")}</td>
                <td className="py-2 text-center">1</td>
                <td className="py-2 text-right">{giftFee} kr</td>
                <td className="py-2 text-right">{giftFee} kr</td>
              </tr>
            )}
          </tbody>
        </table>

        <Separator className="mb-4" />

        {/* Totals */}
        <div className="space-y-1 text-sm">
          {shippingFee > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("admin.receipt.shipping")}</span>
              <span>{shippingFee} kr</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("admin.receipt.subtotalExVat")}</span>
            <span>{subtotalExclVat} kr</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("admin.receipt.vat")}</span>
            <span>{vatAmount} kr</span>
          </div>
          <Separator className="my-2" />
          <div className="flex justify-between text-lg font-black">
            <span>{t("admin.receipt.totalInclVat")}</span>
            <span>{order.total} kr</span>
          </div>
        </div>

        <Separator className="my-6" />

        {/* Payment info */}
        <div className="text-xs text-muted-foreground space-y-1">
          <p>{t("admin.receipt.paymentMethod")} {order.stripe_session_id ? t("admin.receipt.stripeCard") : t("admin.receipt.manualOrder")}</p>
          <p>{t("admin.receipt.status")} {
            t(`admin.status.${order.status}`, order.status)
          }</p>
          {order.stripe_session_id && <p>{t("admin.receipt.stripeRef")} {order.stripe_session_id.slice(0, 20)}…</p>}
          <p className="mt-4">Ikke mva-pliktig omsetning / Sale not subject to VAT</p>
          <p>{t("admin.receipt.legalNote")}</p>
        </div>
      </div>
    </div>
  );
};

export default OrderReceipt;
