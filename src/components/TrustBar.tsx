import { ShieldCheck, Leaf, Heart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMobile } from "@/hooks/useMobile";

const TrustBar = () => {
  const { t } = useTranslation();
  const isMobile = useMobile();
  const items = [
    { icon: ShieldCheck, label: t("trustBar.microplastic") },
    { icon: Leaf, label: t("trustBar.cotton") },
    { icon: Heart, label: isMobile ? t("trustBar.fairtradeMobile") : t("trustBar.fairtrade") },
  ];

  return (
    <section className="border-b border-border/50 bg-card py-4 sm:py-6">
      <div className="container">
        <div className="flex items-center justify-between divide-x divide-border/50 sm:justify-center sm:divide-x">
          {items.map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex flex-1 flex-col items-center gap-1.5 sm:flex-row sm:flex-none sm:gap-2 sm:px-8 md:px-12"
            >
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary md:h-5 md:w-5" />
              </div>
              <span className="text-[10px] sm:text-xs font-bold text-[#423324] md:text-sm">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TrustBar;