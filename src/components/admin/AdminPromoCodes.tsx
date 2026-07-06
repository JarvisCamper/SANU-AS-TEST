import { useEffect, useState } from "react";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, Trash2, Plus } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

type DiscountType = "percent" | "fixed";

interface PromoCode {
  id: string;
  code: string;
  discount_type: DiscountType;
  discount_value: number;
  active: boolean;
  expires_at: string | null;
  usage_limit: number | null;
  used_count: number;
  min_order_amount: number | null;
  created_at: string;
}

const SELECT_COLS =
  "id, code, discount_type, discount_value, active, expires_at, usage_limit, used_count, min_order_amount, created_at";

const AdminPromoCodes = () => {
  const { t } = useTranslation();
  const [codes, setCodes] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("percent");
  const [discountValue, setDiscountValue] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("");

  useEffect(() => {
    fetchCodes();
  }, []);

  const fetchCodes = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("promo_codes")
      .select(SELECT_COLS)
      .order("created_at", { ascending: false });
    if (error) {
      toast.error(t("admin.promo.loadFailed"));
    } else {
      setCodes((data as unknown as PromoCode[]) || []);
    }
    setLoading(false);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    const value = parseInt(discountValue, 10);
    if (!trimmed) return toast.error(t("admin.promo.enterCode"));
    if (!value || value <= 0) return toast.error(t("admin.promo.valuePositive"));
    if (discountType === "percent" && value > 100) return toast.error(t("admin.promo.percentMax"));

    const limitVal = usageLimit.trim() ? parseInt(usageLimit, 10) : null;
    if (limitVal !== null && (!Number.isFinite(limitVal) || limitVal <= 0)) {
      return toast.error(t("admin.promo.usageLimitPositive"));
    }
    const minOrderVal = minOrderAmount.trim() ? parseInt(minOrderAmount, 10) : null;
    if (minOrderVal !== null && (!Number.isFinite(minOrderVal) || minOrderVal < 0)) {
      return toast.error(t("admin.promo.minOrderNonNegative"));
    }
    const expiresIso = expiresAt ? new Date(expiresAt).toISOString() : null;

    setSaving(true);
    const { error } = await supabase.from("promo_codes").insert({
      code: trimmed,
      discount_type: discountType,
      discount_value: value,
      active: true,
      expires_at: expiresIso,
      usage_limit: limitVal,
      min_order_amount: minOrderVal,
    });
    setSaving(false);

    if (error) {
      if (error.code === "23505") toast.error(t("admin.promo.codeExists"));
      else toast.error(t("admin.promo.saveFailed"));
      return;
    }

    toast.success(t("admin.promo.added", { code: trimmed }));
    setCode("");
    setDiscountValue("");
    setExpiresAt("");
    setUsageLimit("");
    setMinOrderAmount("");
    fetchCodes();
  };

  const toggleActive = async (id: string, active: boolean) => {
    const { error } = await supabase.from("promo_codes").update({ active }).eq("id", id);
    if (error) toast.error(t("admin.promo.updateFailed"));
    else setCodes((prev) => prev.map((c) => (c.id === id ? { ...c, active } : c)));
  };

  const handleDelete = async (id: string, codeName: string) => {
    if (!confirm(t("admin.promo.deleteConfirm", { code: codeName }))) return;
    const { error } = await supabase.from("promo_codes").delete().eq("id", id);
    if (error) toast.error(t("admin.promo.deleteFailed"));
    else {
      toast.success(t("admin.promo.deleted"));
      setCodes((prev) => prev.filter((c) => c.id !== id));
    }
  };

  const formatExpiry = (iso: string | null) => {
    if (!iso) return "—";
    const d = new Date(iso);
    const expired = d < new Date();
    return (
      <span className={expired ? "text-destructive" : ""}>
        {d.toLocaleDateString("nb-NO")} {expired ? t("admin.promo.expiredSuffix") : ""}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("admin.promo.addTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-[1fr_180px_140px]">
              <div className="space-y-1.5">
                <Label htmlFor="new-code">{t("admin.promo.code")}</Label>
                <Input
                  id="new-code"
                  placeholder={t("admin.promo.codePlaceholder")}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="uppercase"
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("admin.promo.type")}</Label>
                <Select value={discountType} onValueChange={(v) => setDiscountType(v as DiscountType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">{t("admin.promo.percent")}</SelectItem>
                    <SelectItem value="fixed">{t("admin.promo.fixed")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-value">{t("admin.promo.value")}</Label>
                <Input
                  id="new-value"
                  type="number"
                  min="1"
                  max={discountType === "percent" ? "100" : undefined}
                  placeholder={discountType === "percent" ? "10" : "50"}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="new-expires">{t("admin.promo.expiresOptional")}</Label>
                <Input
                  id="new-expires"
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-limit">{t("admin.promo.usageLimitOptional")}</Label>
                <Input
                  id="new-limit"
                  type="number"
                  min="1"
                  placeholder="100"
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-minorder">{t("admin.promo.minOrderOptional")}</Label>
                <Input
                  id="new-minorder"
                  type="number"
                  min="0"
                  placeholder="500"
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(e.target.value)}
                />
              </div>
            </div>

            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="mr-1 h-4 w-4" /> {t("admin.promo.add")}</>}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("admin.promo.activeCodes")} ({codes.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : codes.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">{t("admin.promo.empty")}</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("admin.promo.code")}</TableHead>
                    <TableHead>{t("admin.promo.type")}</TableHead>
                    <TableHead>{t("admin.promo.value")}</TableHead>
                    <TableHead>{t("admin.promo.usage")}</TableHead>
                    <TableHead>{t("admin.promo.minOrder")}</TableHead>
                    <TableHead>{t("admin.promo.expires")}</TableHead>
                    <TableHead>{t("admin.orders.status")}</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {codes.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono font-bold">{c.code}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {c.discount_type === "percent" ? t("admin.promo.percentLabel") : t("admin.promo.fixedLabel")}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-semibold">
                        {c.discount_type === "percent" ? `${c.discount_value}%` : `${c.discount_value} kr`}
                      </TableCell>
                      <TableCell className="text-sm">
                        {c.used_count}
                        {c.usage_limit !== null ? ` / ${c.usage_limit}` : ""}
                      </TableCell>
                      <TableCell className="text-sm">
                        {c.min_order_amount !== null ? `${c.min_order_amount} kr` : "—"}
                      </TableCell>
                      <TableCell className="text-sm">{formatExpiry(c.expires_at)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch checked={c.active} onCheckedChange={(v) => toggleActive(c.id, v)} />
                          <span className="text-xs text-muted-foreground">
                            {c.active ? t("admin.promo.active") : t("admin.promo.inactive")}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(c.id, c.code)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminPromoCodes;
