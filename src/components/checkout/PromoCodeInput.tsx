import { useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, Tag, X, Check } from "lucide-react";
import { toast } from "sonner";

export interface AppliedPromo {
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  discount_amount: number; // computed by backend, authoritative for preview
}

interface Props {
  applied: AppliedPromo | null;
  subtotal: number;
  email?: string;
  onApply: (promo: AppliedPromo) => void;
  onRemove: () => void;
}

const PromoCodeInput = ({ applied, subtotal, email, onApply, onRemove }: Props) => {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleApply = async () => {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return;

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("validate-promo", {
        body: {
          code: normalized,
          subtotal,
          email: email && email.trim().length > 0 ? email.trim() : null,
        },
      });

      if (error) {
        toast.error(t("promo.invalid"));
        return;
      }

      if (!data?.valid) {
        toast.error(data?.message || t("promo.invalid"));
        return;
      }

      onApply({
        code: data.code,
        discount_type: data.discount_type,
        discount_value: data.discount_value,
        discount_amount: data.discount_amount ?? 0,
      });
      setCode("");
      toast.success(t("promo.applied", { code: data.code }));
    } finally {
      setLoading(false);
    }
  };

  if (applied) {
    const discountLabel =
      applied.discount_type === "percent"
        ? t("promo.percentOff", { value: applied.discount_value })
        : t("promo.fixedOff", { value: applied.discount_value });

    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-primary/40 bg-primary/5 p-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold">{applied.code}</p>
            <p className="text-xs text-muted-foreground">
              {discountLabel} · –{applied.discount_amount} kr
            </p>
          </div>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={onRemove} className="h-8 w-8 p-0">
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <Tag className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleApply();
            }
          }}
          className="pl-9 uppercase"
        />
      </div>
      <Button type="button" variant="outline" onClick={handleApply} disabled={loading || !code.trim()}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("promo.apply")}
      </Button>
    </div>
  );
};

export default PromoCodeInput;
