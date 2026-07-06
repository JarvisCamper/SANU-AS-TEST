import { useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ArrowLeft, Loader2, XCircle, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/contexts/CartContext";
import SEO from "@/components/SEO";

const MAX_RETRIES = 3;
const INITIAL_DELAY = 2000;
const SUPPORT_EMAIL = "sanu.as.no@gmail.com";

const OrderSuccess = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { clearCart } = useCart();
  const sessionId = searchParams.get("session_id");
  const legacyOrderId = searchParams.get("order_id");
  const polled = useRef(false);
  const [verifying, setVerifying] = useState(true);
  const [paymentStatus, setPaymentStatus] = useState<"success" | "failed" | "pending">("pending");
  const [resolvedOrderId, setResolvedOrderId] = useState<string | null>(legacyOrderId);
  const [saleNumber, setSaleNumber] = useState<number | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const verifyPayment = useCallback(async (attempt: number) => {
    if (!sessionId && !legacyOrderId) {
      setVerifying(false);
      setPaymentStatus("failed");
      return;
    }

    setVerifying(true);
    try {
      const payload = sessionId ? { session_id: sessionId } : { order_id: legacyOrderId };
      const { data, error } = await supabase.functions.invoke("verify-payment", { body: payload });

      if (error) throw error;

      if (data?.status === "paid" || data?.status === "shipped") {
        if (data?.order_id) setResolvedOrderId(String(data.order_id));
        if (typeof data?.sale_number === "number") setSaleNumber(data.sale_number);
        setPaymentStatus("success");
        clearCart();
      } else if (attempt < MAX_RETRIES) {
        const delay = INITIAL_DELAY * Math.pow(2, attempt);
        setTimeout(() => verifyPayment(attempt + 1), delay);
        return;
      } else {
        setPaymentStatus("failed");
      }
    } catch (err) {
      console.error("Verify-payment error:", err);
      if (attempt < MAX_RETRIES) {
        const delay = INITIAL_DELAY * Math.pow(2, attempt);
        setTimeout(() => verifyPayment(attempt + 1), delay);
        return;
      }
      setPaymentStatus("failed");
    }
    setVerifying(false);
  }, [sessionId, legacyOrderId, clearCart]);

  useEffect(() => {
    if (polled.current) return;
    polled.current = true;
    const timer = setTimeout(() => verifyPayment(0), INITIAL_DELAY);
    return () => clearTimeout(timer);
  }, [verifyPayment]);

  const handleManualRetry = () => {
    setRetryCount((c) => c + 1);
    polled.current = false;
    verifyPayment(0);
  };

  if (!sessionId && !legacyOrderId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="flex flex-col items-center gap-4 pt-10 pb-8">
            <XCircle className="h-16 w-16 text-destructive" />
            <h1 className="text-2xl font-black">{t("orderSuccess.invalidLink")}</h1>
            <p className="text-muted-foreground">{t("orderSuccess.invalidLinkBody")}</p>
            <Button className="mt-4 rounded-full" onClick={() => navigate("/")}>
              <ArrowLeft className="mr-2 h-4 w-4" /> {t("orderSuccess.backToShop")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <SEO
        title="Takk for bestillingen din | Sanu"
        description="Bestillingen din er bekreftet. Du vil snart få en e-postbekreftelse fra Sanu."
        path="/order-success"
        noindex
      />
      <Card className="w-full max-w-md text-center">
        <CardContent className="flex flex-col items-center gap-4 pt-10 pb-8">
          {verifying ? (
            <>
              <Loader2 className="h-16 w-16 animate-spin text-primary" />
              <h1 className="text-2xl font-black">{t("orderSuccess.verifying")}</h1>
              <p className="text-sm text-muted-foreground">{t("orderSuccess.verifyingHelp")}</p>
            </>
          ) : paymentStatus === "success" ? (
            <>
              <CheckCircle2 className="h-16 w-16 text-primary" />
              <h1 className="text-2xl font-black">{t("orderSuccess.thanks")}</h1>
<p className="text-muted-foreground">{t("orderSuccess.thanksBody")}</p>
              {saleNumber !== null && (
                <p className="text-sm text-muted-foreground">
                  {t("orderSuccess.orderNumber")} <span className="font-mono font-bold text-foreground">SALG-{saleNumber}</span>
                </p>
              )}
              <Button className="mt-4 rounded-full" onClick={() => navigate("/")}>
                <ArrowLeft className="mr-2 h-4 w-4" /> {t("orderSuccess.backToShop")}
              </Button>
            </>
          ) : (
            <>
              <XCircle className="h-16 w-16 text-destructive" />
              <h1 className="text-2xl font-black">{t("orderSuccess.couldNotVerify")}</h1>
              <p className="text-muted-foreground">
                {t("orderSuccess.couldNotVerifyBody")}{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="underline font-semibold">{SUPPORT_EMAIL}</a>.
              </p>
              <div className="flex gap-3 mt-4">
                {retryCount < 3 && (
                  <Button variant="outline" className="rounded-full" onClick={handleManualRetry}>
                    <RefreshCw className="mr-2 h-4 w-4" /> {t("orderSuccess.tryAgain")}
                  </Button>
                )}
                <Button className="rounded-full" onClick={() => navigate("/")}>
                  {t("orderSuccess.toShop")}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default OrderSuccess;
