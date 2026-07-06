import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useCart } from "@/contexts/CartContext";
import { supabase } from "@/integrations/supabase/client";
import { getProductPrice } from "@/lib/pricing";
import { isComingSoon } from "@/lib/productStatus";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { ArrowLeft, Loader2, Package, MapPin, Receipt, Tag, Gift, Truck, Store } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import DeliveryMethodSelector, { type DeliveryMethod } from "@/components/checkout/DeliveryMethodSelector";
import AddressFields, { type AddressFormValues } from "@/components/checkout/AddressFields";
import GiftOption from "@/components/checkout/GiftOption";
import PromoCodeInput, { type AppliedPromo } from "@/components/checkout/PromoCodeInput";
import OrderSummary from "@/components/checkout/OrderSummary";
import SEO from "@/components/SEO";

const GIFT_FEE = 20;
const SHIPPING_FEE = 69;
const FREE_SHIPPING_THRESHOLD = 3;

type CustomerKey = keyof AddressFormValues;
const emptyAddress: AddressFormValues = { name: "", phone: "", street: "", streetNumber: "", zip: "", city: "" };

type PickupLocation = { id: string; name: string; address: string; postal_code: string; city: string; country: string; opening_hours: string | null };


type StockSnapshot = Record<
  string,
  { name: string; price: number; discount_percent: number; stock: number; public_status: string | null; image_url: string | null; color: string | null }
>;

async function getFunctionErrorMessage(err: unknown): Promise<string | null> {
  const context = err && typeof err === "object" && "context" in err ? (err as { context?: unknown }).context : null;

  if (context instanceof Response) {
    const payload = await context.clone().json().catch(() => null);
    if (payload && typeof payload === "object" && "error" in payload) {
      return String((payload as { error: unknown }).error);
    }
  }

  return err instanceof Error && err.message ? err.message : null;
}

const Checkout = () => {
  const { t } = useTranslation();
  const { items, totalItems, isHydrated, removeFromCart } = useCart();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [stockSnapshot, setStockSnapshot] = useState<StockSnapshot>({});
  const [checkingStock, setCheckingStock] = useState(true);
  const [pickupLocations, setPickupLocations] = useState<PickupLocation[]>([]);
  const [pickupLocationId, setPickupLocationId] = useState("");

  const customerSchemaI18n = z.object({
    name: z.string().trim().min(2, t("checkout.validation.nameMin")).max(100),
    phone: z
      .string()
      .trim()
      .regex(/^(\+47)?\s?\d{8}$/, t("checkout.validation.phoneInvalid"))
      .max(20),
    street: z.string().trim().min(2, t("checkout.validation.streetMin")).max(200),
    streetNumber: z.string().trim().min(1, t("checkout.validation.streetNumberRequired")).max(20),
    zip: z
      .string()
      .trim()
      .regex(/^\d{4}$/, t("checkout.validation.zipInvalid")),
    city: z.string().trim().min(2, t("checkout.validation.cityMin")).max(100),
  });
  const emailSchemaI18n = z.string().trim().email(t("checkout.validation.emailInvalid")).max(255);
  const pickupCustomerSchemaI18n = customerSchemaI18n.pick({ name: true, phone: true });

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const effectiveEmail = email;

  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("delivery");

  const [shippingForm, setShippingForm] = useState<AddressFormValues>(emptyAddress);
  const [shippingErrors, setShippingErrors] = useState<Partial<Record<CustomerKey, string>>>({});

  const [billingSame, setBillingSame] = useState(true);
  const [billingForm, setBillingForm] = useState<AddressFormValues>(emptyAddress);
  const [billingErrors, setBillingErrors] = useState<Partial<Record<CustomerKey, string>>>({});

  const [isGift, setIsGift] = useState(false);
  const [giftMessage, setGiftMessage] = useState("");

  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);

  const checkoutItems = items.map((item) => {
    const latest = stockSnapshot[item.product.id];
    return latest
      ? {
          ...item,
          product: {
            ...item.product,
            name: latest.name,
            price: latest.price,
            discount_percent: latest.discount_percent,
            stock: latest.stock,
            public_status: latest.public_status ?? item.product.public_status,
            image_url: latest.image_url ?? item.product.image_url,
            color: latest.color ?? item.product.color,
          },
        }
      : item;
  });

  const subtotal = checkoutItems.reduce((sum, item) => sum + getProductPrice(item.product) * item.quantity, 0);
  // Discount amount is computed by the backend (validate-promo) and stored on the
  // applied promo. Frontend never re-derives it — backend is the single source of truth.
  const discountAmount = appliedPromo ? Math.min(appliedPromo.discount_amount, subtotal) : 0;
  const giftFee = isGift ? GIFT_FEE : 0;
  const shippingFee =
    deliveryMethod === "delivery" && totalItems > 0 && totalItems < FREE_SHIPPING_THRESHOLD ? SHIPPING_FEE : 0;
  const total = Math.max(subtotal - discountAmount + giftFee + shippingFee, 0);
  const selectedPickupLocation = pickupLocations.find((location) => location.id === pickupLocationId);
  const unavailableItems = items.filter((item) => {
    const latest = stockSnapshot[item.product.id];
    const stock = latest ? latest.stock : 0;
    return (latest ? isComingSoon(latest) : true) || stock <= 0 || item.quantity > stock;
  });
  const hasUnavailableItems = unavailableItems.length > 0;

  useEffect(() => {
    if (!isHydrated || items.length === 0) {
      setStockSnapshot({});
      setCheckingStock(false);
      return;
    }

    let cancelled = false;
    const productIds = items.map((item) => item.product.id);

    setCheckingStock(true);
    supabase
      .from("products")
      .select("id, name, price, discount_percent, stock, public_status, image_url, color")
      .in("id", productIds)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.error("Could not verify checkout stock:", error);
          toast.error(t("checkout.stockCheckFailed"));
          setCheckingStock(false);
          return;
        }

        const next: StockSnapshot = {};
        for (const product of data ?? []) {
          next[product.id] = {
            name: product.name,
            price: product.price,
            discount_percent: product.discount_percent ?? 0,
            stock: product.stock ?? 0,
            public_status: product.public_status ?? null,
            image_url: product.image_url ?? null,
            color: product.color ?? null,
          };
        }
        setStockSnapshot(next);
        setCheckingStock(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isHydrated, items, t]);

  useEffect(() => {
    let cancelled = false;

    const applyLocations = (data: unknown) => {
      const locations = ((data as PickupLocation[]) ?? []).map((location) => ({
        ...location,
        opening_hours: location.opening_hours ?? null,
      }));
      setPickupLocations(locations);
      setPickupLocationId((current) => current || locations[0]?.id || "");
    };

    const loadPickupLocations = async () => {
      const withHours = await supabase
        .from("pickup_locations" as never)
        .select("id,name,address,postal_code,city,country,opening_hours")
        .order("sort_order")
        .order("name");

      if (cancelled) return;
      if (!withHours.error) {
        applyLocations(withHours.data);
        return;
      }

      const fallback = await supabase
        .from("pickup_locations" as never)
        .select("id,name,address,postal_code,city,country")
        .order("sort_order")
        .order("name");

      if (cancelled) return;
      if (fallback.error) {
        console.error("Could not load pickup locations:", withHours.error, fallback.error);
        return;
      }
      applyLocations(fallback.data);
    };

    void loadPickupLocations();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (deliveryMethod === "pickup" && pickupLocations.length === 0) setDeliveryMethod("delivery");
  }, [deliveryMethod, pickupLocations.length]);

  const handleShippingChange = (field: CustomerKey, value: string) => {
    setShippingForm((prev) => ({ ...prev, [field]: value }));
    setShippingErrors((prev) => ({ ...prev, [field]: undefined }));
  };
  const handleBillingChange = (field: CustomerKey, value: string) => {
    setBillingForm((prev) => ({ ...prev, [field]: value }));
    setBillingErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (checkingStock) {
      toast.error(t("checkout.stockChecking"));
      return;
    }

    if (hasUnavailableItems) {
      toast.error(t("checkout.unavailableCartToast"));
      return;
    }

    // email
    const emailResult = emailSchemaI18n.safeParse(effectiveEmail);
    if (!emailResult.success) {
      setEmailError(emailResult.error.errors[0].message);
      return;
    }
    setEmailError(undefined);

    // primary form: pickup needs only name+phone, delivery needs full address
    const sErrors: Partial<Record<CustomerKey, string>> = {};
    if (deliveryMethod === "delivery") {
      const r = customerSchemaI18n.safeParse(shippingForm);
      if (!r.success) {
        r.error.errors.forEach((err) => {
          const f = err.path[0] as CustomerKey;
          if (!sErrors[f]) sErrors[f] = err.message;
        });
      }
    } else {
      const r = pickupCustomerSchemaI18n.safeParse(shippingForm);
      if (!r.success) {
        r.error.errors.forEach((err) => {
          const f = err.path[0] as CustomerKey;
          if (!sErrors[f]) sErrors[f] = err.message;
        });
      }
    }

    const bErrors: Partial<Record<CustomerKey, string>> = {};
    if (!billingSame) {
      const r = customerSchemaI18n.safeParse(billingForm);
      if (!r.success) {
        r.error.errors.forEach((err) => {
          const f = err.path[0] as CustomerKey;
          if (!bErrors[f]) bErrors[f] = err.message;
        });
      }
    }

    if (Object.keys(sErrors).length > 0 || Object.keys(bErrors).length > 0) {
      setShippingErrors(sErrors);
      setBillingErrors(bErrors);
      toast.error(t("checkout.fillRequired"));
      return;
    }

    if (deliveryMethod === "pickup" && !selectedPickupLocation) {
      toast.error(t("checkout.selectPickupLocation"));
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        items: checkoutItems.map((item) => ({
          product_id: item.product.id,
          name: item.product.name,
          price: getProductPrice(item.product),
          quantity: item.quantity,
          image_url: item.product.image_url,
          color: item.product.color,
        })),
        customer: {
          name: shippingForm.name,
          email: effectiveEmail,
          phone: shippingForm.phone,
          address: deliveryMethod === "delivery" ? `${shippingForm.street} ${shippingForm.streetNumber}`.trim() : "",
          zip: deliveryMethod === "delivery" ? shippingForm.zip : "",
          city: deliveryMethod === "delivery" ? shippingForm.city : "",
          country: "NO",
        },
        delivery_method: deliveryMethod,
        pickup_location_id: deliveryMethod === "pickup" ? pickupLocationId : null,
        is_gift: isGift,
        gift_message: isGift ? giftMessage : null,
        promo_code: appliedPromo?.code ?? null,
      };

      if (deliveryMethod === "delivery") {
        payload.shipping = {
          shipping_name: shippingForm.name,
          shipping_address: `${shippingForm.street} ${shippingForm.streetNumber}`.trim(),
          shipping_zip: shippingForm.zip,
          shipping_city: shippingForm.city,
          shipping_phone: shippingForm.phone,
          shipping_country: "NO",
        };
      }

      if (!billingSame) {
        payload.billing = {
          billing_same_as_shipping: false,
          billing_name: billingForm.name,
          billing_phone: billingForm.phone,
          billing_address: `${billingForm.street} ${billingForm.streetNumber}`.trim(),
          billing_zip: billingForm.zip,
          billing_city: billingForm.city,
          billing_country: "NO",
        };
      }

      const { data, error } = await supabase.functions.invoke("create-vipps-checkout", { body: payload });
      if (error) throw error;
      if (!data?.url) throw new Error("No checkout URL returned");

      window.location.href = data.url;
    } catch (err) {
      console.error(err);
      const message = await getFunctionErrorMessage(err);
      toast.error(message ?? t("checkout.paymentError"));
    } finally {
      setSubmitting(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (checkingStock) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="flex flex-col items-center gap-4 pt-10 pb-8">
            <Package className="h-16 w-16 text-muted-foreground opacity-40" />
            <h1 className="text-2xl font-black">{t("checkout.emptyCart")}</h1>
            <p className="text-muted-foreground">{t("checkout.emptyCartBody")}</p>
            <Button className="mt-4 rounded-full" onClick={() => navigate("/")}>
              <ArrowLeft className="mr-2 h-4 w-4" /> {t("checkout.backToShop")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (hasUnavailableItems) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col gap-5 pt-10 pb-8">
            <div className="text-center">
              <Package className="mx-auto h-16 w-16 text-muted-foreground opacity-40" />
              <h1 className="mt-4 text-2xl font-black">{t("checkout.unavailableCartTitle")}</h1>
              <p className="mt-2 text-muted-foreground">{t("checkout.unavailableCartBody")}</p>
            </div>
            <div className="space-y-3">
              {unavailableItems.map(({ product, quantity }) => {
                const latest = stockSnapshot[product.id];
                const stock = latest?.stock ?? product.stock ?? 0;
                return (
                  <div key={product.id} className="flex items-center justify-between gap-3 rounded-md border p-3">
                    <div>
                      <p className="font-semibold">{latest?.name ?? product.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {isComingSoon(latest ?? product)
                          ? t("products.comingSoon")
                          : stock <= 0
                            ? t("checkout.itemSoldOut")
                          : t("checkout.itemStockChanged", { count: stock, quantity })}
                      </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => removeFromCart(product.id)}>
                      {t("checkout.removeItem")}
                    </Button>
                  </div>
                );
              })}
            </div>
            <Button className="rounded-full" onClick={() => navigate("/")}>
              <ArrowLeft className="mr-2 h-4 w-4" /> {t("checkout.backToShop")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const pickupLocationDetails = (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t("checkout.pickupBody")}</p>
      <Select value={pickupLocationId} onValueChange={setPickupLocationId}>
        <SelectTrigger className="h-auto min-h-12 rounded-xl border-2 border-primary/40 bg-card px-4 py-3 text-left">
          {selectedPickupLocation ? (
            <div className="flex w-full flex-col gap-1 pr-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="font-semibold text-foreground">{selectedPickupLocation.name}</span>
              {selectedPickupLocation.opening_hours && (
                <span className="text-sm text-muted-foreground sm:text-right">
                  {selectedPickupLocation.opening_hours}
                </span>
              )}
            </div>
          ) : (
            <span className="text-muted-foreground">{t("checkout.choosePickupOption")}</span>
          )}
        </SelectTrigger>
        <SelectContent>
          {pickupLocations.map((location) => (
            <SelectItem key={location.id} value={location.id} className="py-3">
              <div className="flex w-full flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <span className="font-medium">{location.name}</span>
                {location.opening_hours && (
                  <span className="text-sm text-muted-foreground sm:pl-6 sm:text-right">
                    {location.opening_hours}
                  </span>
                )}
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selectedPickupLocation && (
        <p className="text-sm text-muted-foreground">
          {selectedPickupLocation.address}, {selectedPickupLocation.postal_code} {selectedPickupLocation.city}, {selectedPickupLocation.country}
        </p>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-background pb-32 lg:pb-8">
      <SEO
        title="Kasse — Fullfør bestillingen din | Sanu"
        description="Sikker betaling med kort eller Vipps. Frakt med Posten/Bring i hele Norge. Fri frakt ved kjøp av 3 eller flere kosedyr."
        path="/checkout"
        noindex
      />
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="container flex items-center gap-3 py-4">
          <Link
            to="/"
            className="flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> {t("checkout.back")}
          </Link>
          <Separator orientation="vertical" className="h-5" />
          <h1 className="text-lg font-black">{t("checkout.title")}</h1>
        </div>
      </header>

      <main className="container py-6 lg:py-8">
        <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-5 lg:gap-8">
          <div className="lg:col-span-3 space-y-6">
            {/* Delivery method */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Truck className="h-5 w-5 text-primary" /> {t("checkout.deliveryMethod")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <DeliveryMethodSelector
                  value={deliveryMethod}
                  onChange={setDeliveryMethod}
                  pickupAvailable={pickupLocations.length > 0}
                  pickupDetails={deliveryMethod === "pickup" ? pickupLocationDetails : null}
                />
              </CardContent>
            </Card>

            {deliveryMethod === "pickup" && (
              <Card className="hidden border-primary/30 bg-primary/5 lg:block">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Store className="h-5 w-5 text-primary" /> <span className="whitespace-pre-line">{t("checkout.pickupHeading")}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>{pickupLocationDetails}</CardContent>
              </Card>
            )}

            {/* Email */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{t("checkout.contactInfo")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5">
                <Label htmlFor="email">{t("checkout.emailLabel")}</Label>
                <input
                  id="email"
                  type="email"
                  placeholder={t("checkout.emailPlaceholder")}
                  value={effectiveEmail}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailError(undefined);
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:text-sm"
                />
                {emailError && <p className="text-sm text-destructive">{emailError}</p>}
                <p className="text-xs text-muted-foreground">{t("checkout.emailHelp")}</p>
              </CardContent>
            </Card>

            {/* Address / pickup info */}
            {deliveryMethod === "delivery" ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <MapPin className="h-5 w-5 text-primary" /> {t("checkout.shippingAddress")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <AddressFields
                    prefix="ship"
                    values={shippingForm}
                    errors={shippingErrors}
                    onChange={handleShippingChange}
                  />
                </CardContent>
              </Card>
            ) : (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">{t("checkout.yourDetails")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <AddressFields
                      prefix="pickup"
                      values={shippingForm}
                      errors={shippingErrors}
                      onChange={handleShippingChange}
                      showAddress={false}
                    />
                  </CardContent>
                </Card>
              </>
            )}

            {/* Billing toggle */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Receipt className="h-5 w-5 text-primary" /> {t("checkout.billingAddress")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3">
                  <Label htmlFor="billing-same" className="cursor-pointer text-sm font-medium">
                    {t("checkout.billingSame")}
                  </Label>
                  <Switch id="billing-same" checked={billingSame} onCheckedChange={setBillingSame} />
                </div>

                {!billingSame && (
                  <div className="border-t pt-4">
                    <AddressFields
                      prefix="bill"
                      values={billingForm}
                      errors={billingErrors}
                      onChange={handleBillingChange}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Gift */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Gift className="h-5 w-5 text-primary" /> {t("checkout.gift")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <GiftOption
                  isGift={isGift}
                  message={giftMessage}
                  onToggle={setIsGift}
                  onMessageChange={setGiftMessage}
                />
              </CardContent>
            </Card>

            {/* Promo */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Tag className="h-5 w-5 text-primary" /> {t("checkout.promo")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <PromoCodeInput
                  applied={appliedPromo}
                  subtotal={subtotal}
                  email={effectiveEmail}
                  onApply={setAppliedPromo}
                  onRemove={() => setAppliedPromo(null)}
                />
              </CardContent>
            </Card>
          </div>

          {/* Order summary — desktop */}
          <div className="hidden lg:block lg:col-span-2">
            <Card className="sticky top-24">
              <CardHeader>
                <CardTitle className="text-lg">{t("checkout.summary")}</CardTitle>
              </CardHeader>
              <CardContent>
                <OrderSummary
                  items={checkoutItems}
                  subtotal={subtotal}
                  discountAmount={discountAmount}
                  promoCode={appliedPromo?.code ?? null}
                  giftFee={giftFee}
                  shippingFee={shippingFee}
                  total={total}
                  submitting={submitting}
                  submitLabel={t("checkout.payWithVipps")}
                />
              </CardContent>
            </Card>
          </div>

          {/* Order summary — mobile inline (compact reads above bottom bar) */}
          <div className="lg:hidden">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{t("checkout.summary")}</CardTitle>
              </CardHeader>
              <CardContent>
                <OrderSummary
                  items={checkoutItems}
                  subtotal={subtotal}
                  discountAmount={discountAmount}
                  promoCode={appliedPromo?.code ?? null}
                  giftFee={giftFee}
                  shippingFee={shippingFee}
                  total={total}
                  submitting={submitting}
                  showButton={false}
                  submitLabel={t("checkout.payWithVipps")}
                />
              </CardContent>
            </Card>
          </div>
        </form>
      </main>

      {/* Mobile sticky bottom bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t bg-card/95 backdrop-blur p-3 shadow-lg">
        <div className="container flex items-center gap-3">
          <div className="flex-1">
            <p className="text-xs text-muted-foreground">{t("checkout.totalLabel")}</p>
            <p className="text-xl font-black leading-tight">{total} kr</p>
          </div>
          <Button
            type="button"
            onClick={() => {
              const formEl = document.querySelector("form");
              formEl?.requestSubmit();
            }}
            disabled={submitting}
            className="rounded-full px-6 py-6 text-base font-bold"
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> {t("checkout.processing")}
              </>
            ) : (
              t("checkout.payWithVipps")
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
