//no need to refactor 

import { useEffect } from "react";
import AOS from "aos";
import { useTranslation } from "react-i18next";
import OptimizedImage from "@/components/ui/OptimizedImage";

const founderNikita = "/images/nikita-shija-photos/nikita-2.jpeg";
const founderShija = "/images/nikita-shija-photos/shija.png";
const heroCover = "/images/10.png";
const partnersImg = "/images/factory/WFTorg.jpeg";
const sectionWidth = "mx-auto w-full max-w-5xl";
const readingWidth = "mx-auto w-full max-w-3xl";

const OurStory = () => {
  const { t } = useTranslation();
  const nikitaBio = t("ourStoryPage.founders.nikita.bio", { defaultValue: "" });
  const shijaBio = t("ourStoryPage.founders.shija.bio", { defaultValue: "" });
  const foundersBody = t("ourStoryPage.founders.body", { defaultValue: "" });
  const beganP1 = t("ourStoryPage.began.p1", { defaultValue: "" });
  const beganP2 = t("ourStoryPage.began.p2", { defaultValue: "" });
  const beganP3 = t("ourStoryPage.began.p3", { defaultValue: "" });
  const partnershipTitle = t("ourStoryPage.partnership.title", { defaultValue: "" });
  const partnershipP1 = t("ourStoryPage.partnership.p1", { defaultValue: "" });
  const partnershipP2 = t("ourStoryPage.partnership.p2", { defaultValue: "" });
  const partnershipP3 = t("ourStoryPage.partnership.p3", { defaultValue: "" });
  const partnershipLabel = partnershipTitle || t("ourStoryPage.partnership.eyebrow");

  useEffect(() => {
    AOS.refresh();
  }, []);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-12 sm:space-y-16 lg:space-y-20 mt-10 sm:mt-16">
      {/* 1. Himalayan roots - Hero */}
      <section aria-labelledby="story-roots" className={`relative ${sectionWidth}`}>
        <div
          className="relative overflow-hidden rounded-2xl shadow-xl ring-1 ring-border/30"
          data-aos="fade-up"
        >
          <OptimizedImage
            src={heroCover}
            alt={t("ourStoryPage.roots.imageAlt")}
            loading="eager"
            fetchPriority="high"
            width={1600}
            height={900}
            sizes="100vw"
            className="w-full h-64 sm:h-96 md:h-[28rem] lg:h-[32rem] object-cover transform scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-12 lg:p-16 text-white">
            <span className="inline-block text-[10px] font-semibold uppercase tracking-[0.3em] text-white/70 mb-2">
              {t("ourStoryPage.sectionLabel")}
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.3em] text-white/70 mb-4">
              {t("ourStoryPage.roots.eyebrow")}
            </span>
            <h2
              id="story-roots"
              className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black max-w-3xl leading-[1.1]"
            >
              {t("ourStoryPage.roots.title")}
            </h2>
          </div>
        </div>
        
        <p
          className={`mt-6 sm:mt-8 text-base sm:text-xl leading-[1.7] text-foreground/80 text-center ${readingWidth}`}
          data-aos="fade-up"
          data-aos-delay="150"
        >
          {t("ourStoryPage.roots.body")}
        </p>
      </section>

      {/* 2. Where it began */}
      <section aria-labelledby="story-began" className={`relative ${sectionWidth}`}>
        <div className="absolute left-1/2 top-0 -translate-x-1/2 w-px h-8 bg-gradient-to-b from-transparent via-accent/30 to-transparent" />
        
        <div className={readingWidth} data-aos="fade-up" data-aos-delay="50">
          <h2
            id="story-began"
            className="text-3xl sm:text-4xl md:text-4xl lg:text-5xl font-black text-foreground leading-[1.15]"
          >
            {t("ourStoryPage.began.title")}
          </h2>
          <div className="mt-5 sm:mt-6 space-y-4 sm:space-y-5 text-base lg:text-lg leading-[1.8] text-muted-foreground">
            {beganP1 && <p>{beganP1}</p>}
            {beganP2 && <p>{beganP2}</p>}
            {beganP3 && <p>{beganP3}</p>}
          </div>
        </div>
      </section>

      {/* 3. Founders */}
      <section aria-labelledby="story-founders" className={sectionWidth}>
        <div className={`${readingWidth} text-center mb-10`} data-aos="fade-up" data-aos-delay="50">
          <span className="inline-block text-[10px] font-semibold uppercase tracking-[0.3em] text-accent mb-3">
            {t("ourStoryPage.founders.eyebrow")}
          </span>
          <h2
            id="story-founders"
            className="text-3xl sm:text-4xl md:text-4xl lg:text-5xl font-black text-foreground leading-[1.15]"
          >
            {t("ourStoryPage.founders.title")}
          </h2>
          <p className="mt-4 text-base lg:text-lg leading-[1.7] text-muted-foreground">
            {t("ourStoryPage.founders.intro")}
          </p>
        </div>

        <div className="grid gap-8 lg:gap-10 md:grid-cols-2 w-full max-w-4xl mx-auto">
          {/* Nikita */}
          <article
            className="group"
            data-aos="fade-up"
            data-aos-delay="100"
          >
            <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-muted">
              <OptimizedImage
                src={founderNikita}
                alt={t("ourStoryPage.founders.nikita.imageAlt")}
                loading="lazy"
                width={700}
                height={900}
                sizes="(min-width: 1024px) 40vw, 90vw"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            </div>
            <div className="mt-4 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-accent">
                {t("ourStoryPage.founders.nikita.role")}
              </p>
              <h3 className="mt-2 text-xl font-black text-foreground">
                {t("ourStoryPage.founders.nikita.name")}
              </h3>
              {nikitaBio && (
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground max-w-xs mx-auto">
                  {nikitaBio}
                </p>
              )}
            </div>
          </article>

          {/* Shija */}
          <article
            className="group "
            data-aos="fade-up"
            data-aos-delay="200"
          >
            <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-muted">
              <OptimizedImage
                src={founderShija}
                alt={t("ourStoryPage.founders.shija.imageAlt")}
                loading="lazy"
                width={700}
                height={900}
                sizes="(min-width: 1024px) 40vw, 90vw"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            </div>
            <div className="mt-4 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-accent">
                {t("ourStoryPage.founders.shija.role")}
              </p>
              <h3 className="mt-2 text-xl font-black text-foreground">
                {t("ourStoryPage.founders.shija.name")}
              </h3>
              {shijaBio && (
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground max-w-xs mx-auto">
                  {shijaBio}
                </p>
              )}
            </div>
          </article>
        </div>

        {foundersBody && (
          <p
            className={`mt-8 text-base lg:text-lg leading-[1.8] text-muted-foreground ${readingWidth}`}
            data-aos="fade-up"
            data-aos-delay="100"
          >
            {foundersBody}
          </p>
        )}
      </section>

      {/* 4. Partnership */}
      <section
        aria-label={partnershipLabel}
        className={`grid md:grid-cols-2 gap-10 md:gap-8 lg:gap-16 items-center ${sectionWidth}`}
      >
        <div className="md:order-2" data-aos="fade-left" data-aos-delay="100">
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl shadow-lg ring-1 ring-border/20 bg-muted">
            <OptimizedImage
              src={partnersImg}
              alt={t("ourStoryPage.partnership.imageAlt")}
              loading="lazy"
              width={1200}
              height={900}
              sizes="(min-width: 1024px) 45vw, 90vw"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
        <div className="md:order-1" data-aos="fade-right" data-aos-delay="150">
          {partnershipTitle && (
            <h2
              id="story-partnership"
              className="text-3xl sm:text-4xl md:text-4xl lg:text-5xl font-black text-foreground leading-[1.15]"
            >
              {partnershipTitle}
            </h2>
          )}
          <div className="mt-6 space-y-5 text-base lg:text-lg leading-[1.8] text-muted-foreground">
            {partnershipP1 && <p>{partnershipP1}</p>}
            {partnershipP2 && <p>{partnershipP2}</p>}
            {partnershipP3 && <p>{partnershipP3}</p>}
          </div>
        </div>
      </section>
    </div>
  );
};

export default OurStory;
