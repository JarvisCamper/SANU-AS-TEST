import { useEffect } from "react";
import Autoplay from "embla-carousel-autoplay";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useProducts, groupProducts } from "@/hooks/useProducts";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { isSellable } from "@/lib/productStatus";
import { useState } from "react";
import OptimizedImage from "@/components/ui/OptimizedImage";
import ProductPrice from "@/components/ProductPrice";

const ANKLE_BITER_SRC = "/images/heroImages/ankle-biter.webp";

interface HeroCarouselProps {
  id?: string;
}

const HeroCarousel = ({ id }: HeroCarouselProps) => {
  const { t } = useTranslation();
  const { data: products } = useProducts();
  const { data: settings } = useSiteSettings();
  const [api, setApi] = useState<CarouselApi>();
  const [selected, setSelected] = useState(0);

  // Pick a featured / top-seller product image
  const groups = products ? groupProducts(products) : [];
  const inStock = groups.filter((g) => g.variants.some((v) => isSellable(v)));
  const configuredFeatured = settings?.featured_product_id
    ? products?.find((p) => p.id === settings.featured_product_id && isSellable(p))
    : null;
  const topSeller = configuredFeatured ?? inStock[0]?.variants[0] ?? null;

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setSelected(api.selectedScrollSnap());
    onSelect();
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  const scrollToProducts = () => {
    document.getElementById("baby-produkter")?.scrollIntoView({ behavior: "smooth" });
  };

  const slideCount = topSeller ? 3 : 2;

  return (
    <section id={id} className="md:hidden relative w-full mt-16 sm:mt-20 px-2 pt-4 pb-6 snap-start overflow-hidden">
      <Carousel
        setApi={setApi}
        opts={{ loop: true, align: "center", containScroll: false }}
        plugins={[Autoplay({ delay: 4500, stopOnInteraction: false })]}
        className="mx-auto w-full max-w-md"
      >
        <CarouselContent className="gap-3">
          {/* Slide 1 — Ankle Biter */}
          <CarouselItem className="basis-[80%]">
            <div className="relative aspect-[6/8] w-full overflow-hidden rounded-[2rem] bg-card ring-1 ring-foreground/5">
              <OptimizedImage
                src={ANKLE_BITER_SRC}
                alt={t("hero.ankleTitle", { defaultValue: "Ankle Biter" })}
                className="h-full w-full object-cover"
                loading="eager"
                fetchPriority="high"
                width={900}
                height={1200}
                sizes="85vw"
              />
            </div>
          </CarouselItem>

          {/* Slide 2 — Top seller */}
          {topSeller && (
            <CarouselItem className="basis-[80%]">
              <div className="relative aspect-[6/8] w-full overflow-hidden rounded-[2rem] bg-transparent ring-1 ring-foreground/5">
                <OptimizedImage
                  src={topSeller.image_url}
                  alt={topSeller.name}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  width={900}
                  height={1200}
                  sizes="85vw"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-foreground/55 via-foreground/5 to-transparent" />
                <span className="absolute left-4 top-4 inline-flex items-center rounded-full bg-background/90 px-3 py-1 text-[11px] font-bold tracking-wider text-foreground shadow-sm backdrop-blur">
                  {t("hero.topSellerLabel", { defaultValue: "This week's top seller" })}
                </span>
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <h2 className="text-xl font-black leading-tight text-background">{topSeller.name}</h2>
                  <ProductPrice
                    product={topSeller}
                    className="mt-2 inline-flex rounded-full bg-background px-4 py-1.5 text-sm font-black text-foreground"
                  />
                </div>
              </div>
            </CarouselItem>
          )}

          {/* Slide 3 — Card with copy + CTA */}
          <CarouselItem className="basis-[80%]">
            <Card className="aspect-[6/8] w-full overflow-hidden rounded-[2rem] border-foreground/5 bg-card">
              <CardContent className="flex h-full flex-col items-center justify-center p-6 text-center">
                {/* <span className="mb-4 inline-flex items-center rounded-full border border-foreground/10 bg-background/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground/70">
                  {t("hero.eyebrow")}
                </span> */}
                <h2 className="text-3xl font-black leading-[1.1] tracking-tight text-foreground">{t("hero.title")}</h2>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("hero.subtitle")}</p>
                <Button
                  size="lg"
                  onClick={scrollToProducts}
                  className="mt-6 w-full rounded-full bg-primary px-6 py-5 text-sm font-bold text-primary-foreground shadow-md transition-all hover:scale-105 hover:bg-primary/90"
                >
                  <span className="truncate">{t("hero.cta")}</span>
                  <ArrowRight className="ml-1 h-4 w-4 shrink-0" aria-hidden="true" />
                </Button>
              </CardContent>
            </Card>
          </CarouselItem>
        </CarouselContent>
      </Carousel>

      {/* Dot indicators */}
      <div className="mt-4 flex justify-center gap-1.5">
        {Array.from({ length: slideCount }).map((_, idx) => (
          <button
            key={idx}
            type="button"
            aria-label={`Go to slide ${idx + 1}`}
            onClick={() => api?.scrollTo(idx)}
            className="block rounded-full transition-all duration-500"
            style={{
              width: idx === selected ? "18px" : "6px",
              height: "6px",
              background: idx === selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.25)",
            }}
          />
        ))}
      </div>
    </section>
  );
};

export default HeroCarousel;
