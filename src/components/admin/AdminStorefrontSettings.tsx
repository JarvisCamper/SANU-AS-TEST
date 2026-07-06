import { useCallback, useEffect, useMemo, useState } from "react";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Loader2, RefreshCw, Save } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { isComingSoon } from "@/lib/productStatus";
import type { Json } from "@/integrations/supabase/types";

type SettingKey =
  | "banner_intro_en"
  | "banner_intro_no"
  | "banner_body_en"
  | "banner_body_no"
  | "banner_deal_en"
  | "banner_deal_no"
  | "featured_product_id";

interface ProductOption {
  id: string;
  name: string;
  color: string;
  stock: number;
  public_status: string | null;
  published: boolean;
}

const defaultForm: Record<SettingKey, string> = {
  banner_intro_en: "",
  banner_intro_no: "",
  banner_body_en: "",
  banner_body_no: "",
  banner_deal_en: "",
  banner_deal_no: "",
  featured_product_id: "",
};

const toStringValue = (value: Json | undefined) => (typeof value === "string" ? value : "");

const AdminStorefrontSettings = () => {
  const { t } = useTranslation();
  const [form, setForm] = useState(defaultForm);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const sortedProducts = useMemo(
    () =>
      [...products].sort((a, b) => {
        if (a.published !== b.published) return a.published ? -1 : 1;
        return a.name.localeCompare(b.name);
      }),
    [products],
  );

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [{ data: settings, error: settingsError }, { data: productRows, error: productsError }] =
      await Promise.all([
        supabase.from("app_settings").select("key,value"),
        supabase.from("products").select("id,name,color,stock,public_status,published").order("name"),
      ]);

    if (settingsError || productsError) {
      toast.error(t("admin.storefront.loadFailed"));
    } else {
      const next = { ...defaultForm };
      for (const row of (settings ?? []) as { key: SettingKey; value: Json }[]) {
        if (row.key in next) next[row.key] = toStringValue(row.value);
      }
      setForm(next);
      setProducts((productRows as ProductOption[]) ?? []);
    }
    setLoading(false);
  }, [t]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const updateField = (key: SettingKey, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const saveSettings = async () => {
    setSaving(true);
    const rows = (Object.entries(form) as [SettingKey, string][])
      .filter(([, value]) => value.trim() !== "")
      .map(([key, value]) => ({
        key,
        value: value.trim(),
        updated_at: new Date().toISOString(),
      }));

    const keys = Object.keys(form) as SettingKey[];
    const emptyKeys = keys.filter((key) => form[key].trim() === "");

    const { error: upsertError } = rows.length
      ? await supabase.from("app_settings").upsert(rows, { onConflict: "key" })
      : { error: null };

    const { error: deleteError } = emptyKeys.length
      ? await supabase.from("app_settings").delete().in("key", emptyKeys)
      : { error: null };

    setSaving(false);

    if (upsertError || deleteError) {
      toast.error(t("admin.storefront.saveFailed"));
      return;
    }

    toast.success(t("admin.storefront.saved"));
    window.dispatchEvent(new CustomEvent("sanu-settings-updated"));
  };

  const refreshBestsellers = async () => {
    setRefreshing(true);
    const { data, error } = await supabase.rpc("refresh_monthly_bestsellers");
    setRefreshing(false);

    if (error) {
      toast.error(t("admin.storefront.bestsellerRefreshFailed"));
      return;
    }

    const count = typeof data === "number" ? data : 0;
    toast.success(t("admin.storefront.bestsellerRefreshed", { count }));
    window.dispatchEvent(new CustomEvent("sanu-products-updated"));
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("admin.storefront.bannerTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="banner-intro-no">{t("admin.storefront.introNo")}</Label>
            <Input id="banner-intro-no" value={form.banner_intro_no} onChange={(e) => updateField("banner_intro_no", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="banner-intro-en">{t("admin.storefront.introEn")}</Label>
            <Input id="banner-intro-en" value={form.banner_intro_en} onChange={(e) => updateField("banner_intro_en", e.target.value)} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="banner-body-no">{t("admin.storefront.bodyNo")}</Label>
            <Input id="banner-body-no" value={form.banner_body_no} onChange={(e) => updateField("banner_body_no", e.target.value)} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="banner-body-en">{t("admin.storefront.bodyEn")}</Label>
            <Input id="banner-body-en" value={form.banner_body_en} onChange={(e) => updateField("banner_body_en", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="banner-deal-no">{t("admin.storefront.dealNo")}</Label>
            <Input id="banner-deal-no" value={form.banner_deal_no} onChange={(e) => updateField("banner_deal_no", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="banner-deal-en">{t("admin.storefront.dealEn")}</Label>
            <Input id="banner-deal-en" value={form.banner_deal_en} onChange={(e) => updateField("banner_deal_en", e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("admin.storefront.featuredTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>{t("admin.storefront.featuredProduct")}</Label>
            <Select value={form.featured_product_id || "auto"} onValueChange={(value) => updateField("featured_product_id", value === "auto" ? "" : value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">{t("admin.storefront.autoFeatured")}</SelectItem>
                {sortedProducts.map((product) => (
                  <SelectItem key={product.id} value={product.id}>
                    {product.name}
                    {product.color ? ` (${product.color})` : ""}
                    {!product.published ? ` - ${t("admin.product.hidden")}` : ""}
                    {isComingSoon(product) ? ` - ${t("products.comingSoon")}` : product.stock <= 0 ? ` - ${t("products.outOfStock")}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{t("admin.storefront.featuredHelp")}</p>
          </div>

          <Separator />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">{t("admin.storefront.bestsellerTitle")}</p>
              <p className="text-sm text-muted-foreground">{t("admin.storefront.bestsellerHelp")}</p>
            </div>
            <Button type="button" variant="outline" onClick={refreshBestsellers} disabled={refreshing}>
              {refreshing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
              {t("admin.storefront.refreshBestsellers")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={saveSettings} disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          {t("admin.storefront.save")}
        </Button>
      </div>
    </div>
  );
};

export default AdminStorefrontSettings;
