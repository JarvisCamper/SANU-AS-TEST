//reafctored by claude

import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import OptimizedImage from "@/components/ui/OptimizedImage";
import { useHeroSlides } from "@/hooks/useHeroslide";
import { useSlideshow } from "@/hooks/useHeroSlideShow";
import { HeroProps } from "@/lib/interface";

const Hero = ({ id, onViewDetails, onViewAll, noBg }: HeroProps) => {
  const { t } = useTranslation();
  const slides = useHeroSlides();
  const { activeIdx, handleHoverStart } = useSlideshow(slides.length);

  const activeSlide = slides[activeIdx] ?? slides[0];

  const scrollToProducts = () => {
    document
      .getElementById("baby-produkter")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      id={id}
      className={`relative w-full mt-16 sm:mt-20 md:mt-0 overflow-hidden ${noBg ? "" : "bg-plaid-soft"} py-6 sm:py-8 md:py-10 snap-start`}
    >
      {/* Soft warm glow accents */}
      <div className="pointer-events-none absolute -left-32 top-10 h-[32rem] w-[32rem] rounded-full bg-secondary/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-[28rem] w-[28rem] rounded-full bg-primary/15 blur-3xl" />

      <div className="container relative">
        <div className="grid items-center gap-6 md:grid-cols-12 md:gap-8 lg:gap-10">
          {/* ── Left: text column ── */}
          <div className="flex min-w-0 flex-col items-center text-center md:col-span-7 md:items-start md:text-start">
            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="hidden md:inline-flex max-w-full items-center gap-1.5 rounded-full border border-foreground/10 bg-card/70 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-foreground/70 backdrop-blur sm:gap-2 sm:px-4"
            >
              {t("hero.eyebrow")}
            </motion.span>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }}
              className="mt-5 text-3xl font-black leading-[1.1] tracking-tight whitespace-pre-line sm:text-4xl md:text-4xl lg:text-5xl xl:text-6xl"
            >
              <span className="block">{t("hero.title")}</span>
            </motion.h1>

            {t("hero.tagline") && (
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.15 }}
                className="mt-3 text-sm sm:text-base font-medium tracking-wide text-muted-foreground"
              >
                {t("hero.tagline")}
              </motion.p>
            )}

            {t("hero.subtitle")?.trim() && (
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="mt-5 max-w-xl text-sm sm:text-base leading-relaxed text-muted-foreground md:text-base lg:text-lg whitespace-pre-line"
              >
                {t("hero.subtitle")}
              </motion.p>
            )}

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
            >
              <Button
                size="lg"
                onClick={scrollToProducts}
                className="w-full rounded-full bg-primary px-6 py-5 text-sm sm:text-base font-bold text-primary-foreground shadow-md transition-all hover:scale-105 hover:bg-primary/90 sm:w-auto"
              >
                <span className="truncate">{t("hero.cta")}</span>
                <ArrowRight
                  className="ml-1 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              </Button>
            </motion.div>
          </div>


          {/* ── Right: crossfade card ── */}
          <div className="min-w-0 md:col-span-5 mt-5">
            <motion.div
              role="button"
              tabIndex={0}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.25, ease: "easeOut" }}
              onClick={() => {
                if (activeSlide.product) onViewDetails?.(activeSlide.product);
              }}
              onMouseEnter={handleHoverStart}
              className="group relative mx-auto block w-full max-w-sm overflow-hidden rounded-[2rem] bg-card text-left shadow-[0_30px_60px_-30px_hsl(30_30%_20%/0.35)] ring-1 ring-foreground/5 md:max-w-full z-10"
              aria-label={activeSlide.name}
              style={{
                cursor: activeSlide.product ? "pointer" : "default",
              }}
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden">
                {/* Stacked images — crossfade via opacity */}
                {slides.map((slide, idx) => (
                  <OptimizedImage
                    key={slide.id}
                    src={slide.image_url}
                    alt={slide.name}
                    loading={idx === 0 ? "eager" : "lazy"}
                    fetchPriority={idx === 0 ? "high" : "auto"}
                    width={1200}
                    height={1500}
                    sizes="(min-width: 1024px) 40vw, (min-width: 768px) 45vw, 85vw"
                    className="absolute inset-0 h-full w-full object-cover transition-all duration-700 ease-in-out group-hover:scale-[1.04]"
                    style={{
                      opacity: idx === activeIdx ? 1 : 0,
                      zIndex: idx === activeIdx ? 1 : 0,
                    }}
                  />
                ))}

                {/* Gradient overlay */}
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-foreground/55 via-foreground/5 to-transparent"
                  style={{ zIndex: 2 }}
                />

                {/* "Featured" badge */}
                {activeSlide.product && (
                  <span
                    className="absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-foreground shadow-sm backdrop-blur"
                    style={{ zIndex: 3 }}
                  >
                    <Sparkles
                      className="h-3 w-3 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="truncate">{t("hero.featuredLabel")}</span>
                  </span>
                )}

                {/* Dot indicators */}
                {slides.length > 1 && (
                  <div
                    className="absolute bottom-[5.5rem] left-0 right-0 flex justify-center gap-1.5"
                    style={{ zIndex: 3 }}
                  >
                    {slides.map((_, idx) => (
                      <span
                        key={idx}
                        className="block rounded-full transition-all duration-500"
                        style={{
                          width: idx === activeIdx ? "18px" : "6px",
                          height: "6px",
                          background:
                            idx === activeIdx
                              ? "rgba(255,255,255,0.95)"
                              : "rgba(255,255,255,0.45)",
                        }}
                      />
                    ))}
                  </div>
                )}

                {/* Product info overlay */}
                <div
                  className="absolute inset-x-0 bottom-0 p-5 md:p-6"
                  style={{ zIndex: 3 }}
                >
                  {activeSlide.product && (
                    <h2 className="text-2xl font-black leading-tight text-background transition-all duration-500 md:text-3xl">
                      {activeSlide.name}
                    </h2>
                  )}

                  {activeSlide.description && (
                    <p className="mt-1.5 line-clamp-2 max-w-md text-sm text-background/85 transition-all duration-500">
                      {activeSlide.description}
                    </p>
                  )}

                  <div className="mt-3 flex items-center gap-3">
                    {activeSlide.price !== null && (
                      <span className="rounded-full bg-background px-4 py-1.5 text-sm font-black text-foreground">
                        {activeSlide.price} kr
                      </span>
                    )}

                    {activeSlide.product && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewAll?.();
                        }}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-background/90 transition-transform group-hover:translate-x-1"
                      >
                        <span className="truncate">{t("hero.viewAll")}</span>
                        <ArrowRight
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;