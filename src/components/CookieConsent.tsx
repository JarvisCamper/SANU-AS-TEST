//not really needed

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ROUTES } from "@/lib/urls";

const CookieConsent = () => {
  const [visible, setVisible] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    const consent = localStorage.getItem("sanu-cookie-consent");
    if (!consent) {
      const timer = setTimeout(() => setVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const accept = () => {
    localStorage.setItem("sanu-cookie-consent", "accepted");
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-lg rounded-2xl border border-border bg-card p-5 shadow-xl"
        >
          <p className="text-sm leading-relaxed text-muted-foreground">
            <Trans
              i18nKey="cookies.text"
              components={{
                termsLink: (
                  <Link
                    to={ROUTES.policies.terms}
                    className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
                  />
                ),
              }}
            />
          </p>
          <div className="mt-3 flex gap-3">
            <Button size="sm" className="rounded-full bg-primary text-primary-foreground hover:bg-primary/90" onClick={accept}>
              {t("cookies.accept")}
            </Button>
            <Button size="sm" variant="ghost" className="rounded-full" onClick={accept}>
              {t("cookies.close")}
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CookieConsent;
