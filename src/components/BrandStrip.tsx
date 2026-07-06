//no need to refactor

import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import { CARDS } from "@/lib/constants";

const BrandStrip = () => {
  const { t } = useTranslation();

  return (
    <section
      id="historien"
      aria-labelledby="brand-strip-heading"
      className="relative py-10 sm:py-14 md:py-20"
    >
      <h2 id="brand-strip-heading" className="sr-only">
        {t("brandStrip.story.title")}
      </h2>
      <div className="container">
        <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
          {CARDS.map((card, i) => (
            <motion.article
              key={card.key}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.45, delay: i * 0.08 }}
              className="flex flex-col items-center rounded-2xl bg-card/95 p-6 sm:p-8 text-center shadow-[0_2px_12px_rgba(0,0,0,0.04)] ring-1 ring-border/40"
            >
              <h3 className="text-xl sm:text-2xl font-black text-foreground">
                {t(`brandStrip.${card.key}.title`)}
              </h3>
              <p className="mt-3 sm:mt-4 text-sm sm:text-base leading-relaxed text-muted-foreground">
                {t(`brandStrip.${card.key}.body`)}
              </p>
              <Link
                to={card.to}
                className="mt-5 sm:mt-6 inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-foreground underline-offset-2 transition hover:bg-accent/90 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px]"
              >
                {t(`brandStrip.${card.key}.cta`)}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default BrandStrip;
