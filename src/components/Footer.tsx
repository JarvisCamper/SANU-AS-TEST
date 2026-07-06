//refactored

import { Instagram, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BUSINESS } from "@/lib/constants";
import { FOOTER_ROUTES } from "@/lib/urls";
import { FooterProps } from "@/lib/interface";
import { useTranslation } from "react-i18next";


const Footer = ({ email, submitting, onEmailChange, onSubmit, onNavigate, onScrollTo }: FooterProps) => {
  const { t } = useTranslation();
  
  const handleLinkClick = (item: { path: string; scrollTo?: string }) => {
    if (item.scrollTo && onScrollTo) {
      onScrollTo(item.scrollTo);
    } else {
      onNavigate(item.path);
    }
  };
  
  return (
    <footer className="border-t border-border/50 bg-card font-nunito">
      <div className="container py-6 sm:py-8 md:py-10 lg:py-12">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-3">
          <div>
            <h3 className="mb-2 border-b border-border pb-2 text-md font-medium">{t("footer.explore")}</h3>
            <div className="flex flex-col">
              {FOOTER_ROUTES.explore.map((item, index) => (
                <div
                  key={item.labelKey}
                  className={`cursor-pointer border-b border-border/50 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground/70 ${index === FOOTER_ROUTES.explore.length - 1 ? "border-b-0" : ""}`}
                  onClick={() => handleLinkClick(item)}
                >
                  {t(item.labelKey)}
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 border-b border-border pb-2 text-md font-medium">{t("footer.policies")}</h3>
            <div className="flex flex-col">
              {FOOTER_ROUTES.policies.map((item, index) => (
                <div
                  key={item.labelKey}
                  className={`cursor-pointer border-b border-border/50 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground/70 ${index === FOOTER_ROUTES.policies.length - 1 ? "border-b-0" : ""}`}
                  onClick={() => onNavigate(item.path)}
                >
                  {t(item.labelKey)}
                </div>
              ))}
            </div>
          </div>

          <div className="col-span-2 md:col-span-1">
            <h3 className="mb-2 border-b border-border pb-2 text-md font-medium">{t("footer.newsletter")}</h3>
            <p className="text-sm text-muted-foreground mb-3">{t("footer.newsletterDescription")}</p>

            <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <Input
                type="email"
                placeholder={t("footer.emailPlaceholder")}
                value={email}
                onChange={(e) => onEmailChange(e.target.value)}
                className="h-9 flex-1 text-sm bg-transparent border-foreground/30 focus-visible:ring-0 focus-visible:border-foreground"
                required
              />
              <Button
                type="submit"
                disabled={submitting}
                className="h-9 px-5 text-xs sm:text-sm font-normal bg-primary/90 hover:bg-primary"
              >
                {submitting ? t("newsletter.submitting") : t("footer.subscribe")}
              </Button>
            </form>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center gap-4 border-t border-border/50 pt-8 text-center sm:gap-5 md:flex-row md:items-center md:justify-between md:text-left">
          <div className="flex items-center gap-3">
            <a
              href={BUSINESS.instagram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("footer.social.instagram")}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-foreground/60 transition hover:bg-foreground/5 hover:text-foreground"
            >
              <Instagram className="h-5 w-5" />
            </a>
            <a
              href={`mailto:${BUSINESS.email}`}
              aria-label={t("footer.social.email")}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-foreground/60 transition hover:bg-foreground/5 hover:text-foreground"
            >
              <Mail className="h-5 w-5" />
            </a>
          </div>

          <p className="text-[10px] sm:text-xs leading-relaxed text-muted-foreground">
            © {new Date().getFullYear()} {BUSINESS.name} · {t("footer.orgNumberLabel")}: {BUSINESS.orgNumber} ·{" "}
            <a href={`mailto:${BUSINESS.email}`} className="hover:text-foreground">
              {BUSINESS.email}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
