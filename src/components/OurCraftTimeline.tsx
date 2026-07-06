import { useEffect, type ReactNode } from "react";
import AOS from "aos";
import { useTranslation } from "react-i18next";
import { Heart, Package, Scissors, Sprout } from "lucide-react";
import OptimizedImage from "@/components/ui/OptimizedImage";

type Step = {
  key: "cotton" | "cut" | "stitch" | "ship";
  icon: ReactNode;
  image: string;
};

const STEPS: Step[] = [
  { key: "cotton", icon: <Sprout className="h-5 w-5" />, image: "/images/factory/weavingWool.png" },
  { key: "cut", icon: <Scissors className="h-5 w-5" />, image: "/images/factory/lady-cutting-fabric.jpeg" },
  { key: "stitch", icon: <Heart className="h-5 w-5" />, image: "/images/factory/sewing.png" },
  { key: "ship", icon: <Package className="h-5 w-5" />, image: "/images/nepal-workshop.jpg" },
];

const OurCraftTimeline = () => {
  const { t } = useTranslation();
  const intro = t("ourCraftTimeline.intro", { defaultValue: "" });
  const subtitle = t("ourCraftTimeline.subtitle", { defaultValue: "" });
  const partnershipP3 = t("ourCraftTimeline.partnership.p3", { defaultValue: "" });

  useEffect(() => {
    AOS.refresh();
  }, []);

  return (
    <section aria-labelledby="craft-timeline-heading" className="py-12 sm:py-16 lg:py-20">
      <div className="mx-auto max-w-4xl">
        <div className="space-y-4">
          <h2 className="text-2xl sm:text-3xl font-black text-foreground">
            {t("ourCraftTimeline.why.title")}
          </h2>
          <p className="text-base sm:text-lg leading-relaxed text-muted-foreground">
            {t("ourCraftTimeline.why.p1")}
          </p>
          <p className="text-base sm:text-lg leading-relaxed text-muted-foreground">
            {t("ourCraftTimeline.why.p2")}
          </p>
          <p className="text-base sm:text-lg leading-relaxed text-muted-foreground">
            {t("ourCraftTimeline.why.p3")}
          </p>
        </div>
      </div>

      <div className="mx-auto mt-16 max-w-6xl sm:mt-20 lg:mt-24">
        <div className="mx-auto mb-14 max-w-3xl text-center sm:mb-20">
          <span
            className="inline-block text-xs sm:text-sm font-bold uppercase tracking-[0.3em] text-accent"
            data-aos="fade-up"
          >
            {t("ourCraftTimeline.sectionLabel")}
          </span>
          <h2
            id="craft-timeline-heading"
            className="mt-4 text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-foreground"
            data-aos="fade-up"
          >
            {t("ourCraftTimeline.title")}
          </h2>
          <div
            className="mt-4 space-y-3 text-base sm:text-lg text-muted-foreground"
            data-aos="fade-up"
            data-aos-delay="80"
          >
            {subtitle && <p>{subtitle}</p>}
            {intro && <p>{intro}</p>}
          </div>
        </div>

        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute left-5 md:left-1/2 top-0 bottom-0 w-0.5 md:-translate-x-1/2 bg-gradient-to-b from-accent/30 via-accent/60 to-accent/20 rounded-full"
          />

          <ol className="space-y-16 md:space-y-24">
            {STEPS.map((step, i) => {
              const iconLeft = i % 2 === 0;

              return (
                <li
                  key={step.key}
                  className="relative md:grid md:grid-cols-2 md:gap-16 lg:gap-20 md:items-center"
                >
                  <span
                    aria-hidden="true"
                    className="hidden md:block absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-3 w-3 rounded-full bg-accent ring-4 ring-background z-10"
                  />

                  <span
                    aria-hidden="true"
                    className="md:hidden absolute left-5 -translate-x-1/2 top-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-md ring-4 ring-background"
                    data-aos="zoom-in"
                  >
                    {step.icon}
                  </span>

                  <div
                    className={`pl-16 md:pl-0 ${
                      iconLeft
                        ? "md:order-1 md:pr-8 lg:pr-12 md:text-right md:items-end"
                        : "md:order-2 md:pl-8 lg:pl-12 md:text-left md:items-start"
                    } md:flex md:flex-col`}
                    data-aos="fade-up"
                    data-aos-delay="120"
                  >
                    <div
                      className={`hidden md:flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-md ${
                        iconLeft ? "self-end" : "self-start"
                      }`}
                    >
                      {step.icon}
                    </div>
                    <span className="mt-4 inline-block text-xs font-bold uppercase tracking-[0.2em] text-accent">
                      {t("ourCraftTimeline.stepLabel", { n: i + 1 })}
                    </span>
                    <h3 className="mt-2 text-xl sm:text-2xl lg:text-3xl font-black text-foreground">
                      {t(`ourCraftTimeline.steps.${step.key}.title`)}
                    </h3>
                    <p className="mt-3 max-w-md text-base lg:text-lg leading-relaxed text-muted-foreground">
                      {t(`ourCraftTimeline.steps.${step.key}.body`)}
                    </p>
                  </div>

                  <div
                    className={`pl-16 md:pl-0 mt-6 md:mt-0 ${
                      iconLeft ? "md:order-2 md:pl-8 lg:pl-12" : "md:order-1 md:pr-8 lg:pr-12"
                    }`}
                    data-aos={iconLeft ? "fade-left" : "fade-right"}
                    data-aos-delay="160"
                  >
                    <OptimizedImage
                      src={step.image}
                      alt={t(`ourCraftTimeline.steps.${step.key}.title`)}
                      loading="lazy"
                      width={1200}
                      height={900}
                      sizes="(min-width: 1024px) 45vw, 90vw"
                      className="w-full h-60 sm:h-72 md:h-80 lg:h-96 object-cover rounded-2xl shadow-md ring-1 ring-border/40"
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="mt-16 sm:mt-20 lg:mt-24 mx-auto max-w-4xl" data-aos="fade-up">
          <h2 className="text-2xl sm:text-3xl font-black text-foreground">
            {t("ourCraftTimeline.partnership.title")}
          </h2>
          <div className="mt-4 space-y-4 text-base sm:text-lg leading-relaxed text-muted-foreground">
            <p>{t("ourCraftTimeline.partnership.p1")}</p>
            <p>{t("ourCraftTimeline.partnership.p2")}</p>
            {partnershipP3 && <p>{partnershipP3}</p>}
          </div>
        </div>
      </div>
    </section>
  );
};

export default OurCraftTimeline;
