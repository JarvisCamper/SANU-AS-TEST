import { useEffect, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2, ArrowLeft, Package } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { usePurchaseHistory } from "@/hooks/usePurchaseHistory";
import SEO from "@/components/SEO";

const Account = () => {
  const { t, i18n } = useTranslation();
  const { user, loading: authLoading } = useAuth();
  const { orders, loading: ordersLoading } = usePurchaseHistory();

  const [fullName, setFullName] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const orderDateLocale = i18n.language || "no";

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("full_name")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setFullName(data?.full_name ?? "");
        setProfileLoading(false);
      });
  }, [user]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) return <Navigate to="/" replace />;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .upsert({ user_id: user.id, full_name: fullName });
    setSaving(false);
    if (error) toast.error(t("account.saveFailed", "Kunne ikke lagre"));
    else toast.success(t("account.saved", "Lagret"));
  };

  return (
    <div className="min-h-screen bg-background pb-16">
      <SEO
        title={t("account.seoTitle", "Min konto | Sanu")}
        description={t("account.seoDescription", "Min konto og kjøpshistorikk.")}
        path="/konto"
        noindex
      />
      <header className="border-b bg-card/95 backdrop-blur">
        <div className="container flex items-center gap-3 py-4">
          <Link
            to="/"
            className="flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> {t("checkout.back", "Tilbake")}
          </Link>
        </div>
      </header>

      <main className="container max-w-3xl py-8 space-y-6">
        <h1 className="text-2xl font-black">{t("account.title", "Min konto")}</h1>

        <Card>
          <CardHeader>
            <CardTitle>{t("account.profile", "Profil")}</CardTitle>
          </CardHeader>
          <CardContent>
            {profileLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : (
              <form onSubmit={saveProfile} className="space-y-3 max-w-md">
                <div className="space-y-1.5">
                  <Label>{t("auth.email", "E-post")}</Label>
                  <Input value={user.email ?? ""} disabled />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-name">{t("auth.fullName", "Navn")}</Label>
                  <Input
                    id="profile-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {t("account.save", "Lagre")}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-primary" />
              {t("account.orders", "Kjøpshistorikk")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {ordersLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : orders.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("account.noOrders", "Ingen bestillinger ennå.")}
              </p>
            ) : (
              <ul className="space-y-3">
                {orders.map((o) => (
                  <li key={o.id} className="rounded-lg border p-4">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <p className="text-sm font-semibold">
                          #{o.order_number || o.id} ·{" "}
                          {new Date(o.created_at).toLocaleDateString(orderDateLocale)}
                        </p>
                        <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                          {o.order_items.map((it) => (
                            <li key={it.id}>
                              {it.products?.name ?? it.product_name ?? t("account.productFallback", "Produkt")} ×{it.quantity}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{o.total} kr</p>
                        <Badge variant="secondary" className="mt-1">
                          {t(`admin.status.${o.status}`, o.status)}
                        </Badge>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default Account;
