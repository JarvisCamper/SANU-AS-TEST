import { Baby } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";

interface SectionSeparatorProps {
  id?: string;
  label?: string;
  i18nKey?: string;
  icon?: ReactNode;
  className?: string;
}

const SectionSeparator = ({ id, label, i18nKey = "sections.products", icon, className = "" }: SectionSeparatorProps) => {
  const { t } = useTranslation();
  const text = label ?? t(i18nKey, { defaultValue: t("header.nav.products") });

  return (
    <div id={id} className={`w-full mt-12 sm:mt-16 md:mt-20 ${className}`}>
      <div className="container">
        <div className="flex items-center justify-center gap-3 sm:gap-4">          

          <h2
            className="text-xl sm:text-2xl md:text-4xl lg:text-5xl font-black tracking-tight leading-tight"
            aria-label={t("sections.separatorAria", { label: text })}
          >
            {text}
          </h2>
        </div>
      </div>
    </div>
  );
};

export default SectionSeparator;
