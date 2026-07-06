import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Loader2, Printer, X, ClipboardList, Gift } from "lucide-react";
import { getColorHex } from "@/lib/colors";
import OptimizedImage from "@/components/ui/OptimizedImage";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { BUSINESS } from "@/lib/constants";
import SEO from "@/components/SEO";

interface PackingSlipOrderItem {
  id: string;
  product_id: string | null;
  quantity: number;
  price: number;
  product_name?: string | null;
  product_color?: string | null;
  product_image_url?: string | null;
  products: { name: string; color: string; image_url: string } | null;
}

interface PackingSlipOrder {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_address: string;
  customer_zip: string;
  customer_city: string;
  shipping_name: string | null;
  shipping_address: string | null;
  shipping_zip: string | null;
  shipping_city: string | null;
  total: number;
  discount_amount?: number | null;
  status: string;
  created_at: string;
  order_number: string | null;
  sale_number: number | null;
  is_gift: boolean | null;
  gift_message: string | null;
  gift_fee?: number | null;
  order_items: PackingSlipOrderItem[];
}

const SENDER = {
  name: BUSINESS.name,
  org: `Org.nr: ${BUSINESS.orgNumber}`,
  address: "",
  zip: "",
  city: BUSINESS.country,
  email: BUSINESS.email,
};

const PackingSlip = () => {
  const { t, i18n } = useTranslation();
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { isAdmin, loading: authLoading } = useAdminAuth();
  const [order, setOrder] = useState<PackingSlipOrder | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    i18n.changeLanguage("no");
  }, [i18n]);

  useEffect(() => {
    if (!isAdmin) return;

    const loadOrder = async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*, products(name, color, image_url))")
        .eq("id", orderId)
        .single();

      if (error || !data) {
        navigate("/admin");
        return;
      }
      setOrder(data as unknown as PackingSlipOrder);
      setLoading(false);
    };
    loadOrder();
  }, [orderId, navigate, isAdmin]);

  useEffect(() => {
    if (order && !loading) {
      // Auto-trigger print dialog
      setTimeout(() => window.print(), 500);
    }
  }, [order, loading]);

  if (loading || !order) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const shortOrderId = order.sale_number ? `SALG-${order.sale_number}` : "SALG-UNASSIGNED";
  const orderDate = new Date(order.created_at).toLocaleDateString("nb-NO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const totalItems = order.order_items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = order.order_items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discountAmount = order.discount_amount ?? 0;
  const giftFee = order.gift_fee ?? 0;
  const shippingFee = Math.max(order.total - (subtotal - discountAmount + giftFee), 0);

  return (
    <>
      <SEO
        title={`${t("admin.packingSlip.title")} | Sanu`}
        description={t("admin.packingSlip.description")}
        path="/packing-slip"
        noindex
      />
      <style>{`
        @media print {
          body { margin: 0; padding: 0; }
          .no-print { display: none !important; }
          @page { size: A4; margin: 15mm; }
        }
      `}</style>

      {/* Print button - hidden during print */}
      <div className="no-print fixed top-4 right-4 z-50 flex gap-2">
        <button
          onClick={() => window.print()}
          className="rounded-lg bg-foreground text-background px-4 py-2 text-sm font-medium shadow-lg hover:opacity-90"
        >
          <Printer className="inline h-4 w-4 mr-1" aria-hidden="true" /> {t("admin.common.print")}
        </button>
        <button
          onClick={() => window.close()}
          className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium shadow-lg hover:bg-muted"
        >
          <X className="inline h-4 w-4 mr-1" aria-hidden="true" /> {t("admin.common.close")}
        </button>
      </div>

      <div className="mx-auto max-w-[210mm] bg-white text-black p-8 font-sans" style={{ minHeight: "297mm" }}>
        {/* Header with logo */}
        <div className="flex items-start justify-between border-b-2 border-gray-200 pb-6 mb-6">
          <div className="flex items-center gap-4">
            <OptimizedImage
              src="/images/sanu-logo.png"
              alt="Sanu"
              className="h-14"
              loading="eager"
              width={160}
              height={64}
            />
            <div>
              <h1 className="text-2xl font-black tracking-tight">{t("admin.packingSlip.title")}</h1>
              <p className="text-sm text-gray-500 mt-0.5">{t("admin.packingSlip.subtitle")}</p>
            </div>
          </div>
          <div className="text-right text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Salgs-ID</p>
            <p className="font-black text-xl font-mono tracking-wide">{shortOrderId}</p>
            <p className="text-gray-500">{orderDate}</p>
          </div>
        </div>

        {/* Sender & Recipient */}
        <div className="grid grid-cols-2 gap-8 mb-8">
          <div>
            <h2 className="text-xs font-bold uppercase text-gray-400 tracking-wider mb-2">{t("admin.packingSlip.sender")}</h2>
            <div className="rounded-lg border border-gray-200 p-4 text-sm">
              <p className="font-bold">{SENDER.name}</p>
              <p className="text-gray-500">{SENDER.org}</p>
              <p className="text-gray-500 mt-1">{SENDER.email}</p>
            </div>
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase text-gray-400 tracking-wider mb-2">{t("admin.packingSlip.recipient")}</h2>
            <div className="rounded-lg border-2 border-gray-800 p-4 text-sm">
              <p className="font-bold text-base">{order.shipping_name || order.customer_name}</p>
              {(order.shipping_address || order.customer_address) && <p>{order.shipping_address || order.customer_address}</p>}
              <p>{order.shipping_zip || order.customer_zip} {order.shipping_city || order.customer_city}</p>
              {order.customer_phone && (
                <p className="mt-1">
                  <span className="text-gray-500">{t("admin.packingSlip.phone")}</span> {order.customer_phone}
                </p>
              )}
              <p className="mt-1">
                <span className="text-gray-500">{t("admin.packingSlip.email")}</span> {order.customer_email}
              </p>
              {order.shipping_name && (
                <div className="mt-2 pt-2 border-t border-gray-200">
                  <p className="text-xs text-gray-500">{t("admin.packingSlip.orderedBy")} {order.customer_name}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Order contents */}
        <div className="mb-8">
          <h2 className="text-xs font-bold uppercase text-gray-400 tracking-wider mb-3">
            {t("admin.packingSlip.contents")} ({totalItems} {totalItems === 1 ? t("admin.packingSlip.itemSingular") : t("admin.packingSlip.itemPlural")})
          </h2>
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b-2 border-gray-200">
                <th className="py-2 text-left text-sm font-semibold w-16"></th>
                <th className="py-2 text-left text-sm font-semibold">{t("admin.packingSlip.product")}</th>
                <th className="py-2 text-center text-sm font-semibold w-20">{t("admin.packingSlip.quantity")}</th>
                <th className="py-2 text-right text-sm font-semibold w-24">{t("admin.packingSlip.price")}</th>
              </tr>
            </thead>
            <tbody>
              {order.order_items.map((item) => (
                <tr key={item.id} className="border-b border-gray-100">
                  <td className="py-3">
                    {(item.products?.image_url || item.product_image_url) && (
                      <OptimizedImage
                        src={item.products?.image_url || item.product_image_url || ""}
                        alt={item.products?.name || item.product_name || ""}
                        className="h-12 w-12 rounded-md object-cover border border-gray-200"
                        loading="lazy"
                        width={96}
                        height={96}
                        sizes="48px"
                      />
                    )}
                  </td>
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{item.products?.name || item.product_name || t("admin.packingSlip.unknown")}</span>
                      {(item.products?.color || item.product_color) && (
                        <span
                          className="inline-block h-3 w-3 rounded-full border border-gray-300"
                          style={{ backgroundColor: getColorHex(item.products?.color || item.product_color || "") }}
                        />
                      )}
                    </div>
                  </td>
                  <td className="py-3 text-center font-bold">{item.quantity}</td>
                  <td className="py-3 text-right">{item.price * item.quantity} kr</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-200">
                <td colSpan={2}></td>
                <td className="py-3 text-center font-bold text-sm text-gray-500">{t("admin.packingSlip.sum")}</td>
                <td className="py-3 text-right font-black text-lg">{order.total} kr</td>
              </tr>
              <tr>
                <td colSpan={2}></td>
                <td className="text-center text-sm text-gray-500">{t("admin.packingSlip.shipping")}</td>
                <td className={`text-right text-sm font-semibold ${shippingFee > 0 ? "" : "text-green-600"}`}>
                  {shippingFee > 0 ? `${shippingFee} kr` : t("admin.packingSlip.free")}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Gift note — visible cue for packer + personal message printed on the slip */}
        {order.is_gift && (
          <div className="rounded-lg border-2 border-gray-800 bg-yellow-50 p-5 mb-6 text-sm">
            <h3 className="font-bold mb-2 inline-flex items-center gap-1.5">
              <Gift className="h-4 w-4" aria-hidden="true" /> {t("admin.packingSlip.giftOrder")}
            </h3>
            {order.gift_message ? (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">{t("admin.packingSlip.giftMessageForPackage")}</p>
                <p className="italic whitespace-pre-wrap leading-relaxed">"{order.gift_message}"</p>
              </div>
            ) : (
              <p className="text-xs text-gray-600 italic">{t("admin.packingSlip.noGiftMessage")}</p>
            )}
          </div>
        )}

        {/* Angrerett info — legally required for Norwegian e-commerce */}
        <div className="rounded-lg bg-gray-50 border border-gray-200 p-5 mb-8 text-sm">
          <h3 className="font-bold mb-2 inline-flex items-center gap-1.5"><ClipboardList className="h-4 w-4" aria-hidden="true" /> {t("admin.packingSlip.returnRight")}</h3>
          <p className="text-gray-600 leading-relaxed">
            {t("admin.packingSlip.returnText", { email: BUSINESS.email })}
          </p>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 pt-4 flex items-center justify-between text-xs text-gray-400">
          <div>
            <p>{SENDER.name} · {SENDER.org}</p>
            <p>{SENDER.email}</p>
          </div>
          <div className="text-right">
            <p>{t("admin.packingSlip.thanks")}</p>
            <p className="font-medium text-gray-500">sanu.no</p>
          </div>
        </div>
      </div>
    </>
  );
};

export default PackingSlip;
