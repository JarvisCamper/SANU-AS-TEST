import type { ReactNode } from "react";
import { Truck, Store } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

export type DeliveryMethod = "delivery" | "pickup";

interface Props {
  value: DeliveryMethod;
  onChange: (value: DeliveryMethod) => void;
  pickupAvailable?: boolean;
  pickupDetails?: ReactNode;
}

const DeliveryMethodSelector = ({ value, onChange, pickupAvailable = true, pickupDetails }: Props) => {
  const { t } = useTranslation();
  const OPTIONS: { value: DeliveryMethod; label: string; description?: string; icon: typeof Truck }[] = [
    { value: "delivery", label: t("delivery.delivery"), description: t("delivery.deliveryDescription"), icon: Truck },
    ...(pickupAvailable ? [{ value: "pickup" as const, label: t("delivery.pickup"), description: t("delivery.pickupDescription"), icon: Store }] : []),
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const selected = value === opt.value;
        return (
          <div
            key={opt.value}
            className={cn(
              "flex flex-col items-start gap-1.5 rounded-xl border-2 p-4 text-left transition-all",
              selected
                ? "border-primary bg-primary/5 shadow-sm"
                : "border-border bg-card hover:border-primary/40"
            )}
          >
            <button type="button" onClick={() => onChange(opt.value)} className="flex w-full flex-col items-start gap-1.5 text-left">
              <div className={cn("flex h-9 w-9 items-center justify-center rounded-lg", selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                <Icon className="h-4 w-4" />
              </div>
              <p className="whitespace-pre-line text-sm font-bold">{opt.label}</p>
              {opt.description && <p className="text-xs text-muted-foreground">{opt.description}</p>}
            </button>
            {selected && opt.value === "pickup" && pickupDetails && (
              <div className="mt-3 w-full border-t border-primary/20 pt-4 lg:hidden">{pickupDetails}</div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default DeliveryMethodSelector;
