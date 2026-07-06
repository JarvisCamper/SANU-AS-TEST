import { useMemo, useState } from "react";
import { useCartDrawer } from "@/hooks/useCartDrawer";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import CartDrawer from "@/components/CartDrawer";
import { useCart } from "@/contexts/CartContext";
import NotFound from "./NotFound";
import OurCraftTimeline from "@/components/OurCraftTimeline";
import OurStory from "@/components/OurStory";

import { useNewsletter } from "@/hooks/useNewsletter";
import { ABOUT_SLUG_TO_KEY } from "@/lib/urls";

const About = () => {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { totalItems } = useCart();
  const [cartOpen, setCartOpen] = useCartDrawer();
  const { email, setEmail, submitting, handleNewsletter } = useNewsletter(t);

  const tKey = useMemo(() => (slug ? ABOUT_SLUG_TO_KEY[slug] : undefined), [slug]);

  if (!tKey) return <NotFound />;

  const path = `/om-oss/${slug}`;
  const title = t(`about.${tKey}.title`);
  const lead = t(`about.${tKey}.lead`);
  const description = lead || title;

  return (
    <div className="min-h-screen bg-background pt-16 md:pt-20">
      <SEO
        title={t(`about.${tKey}.seoTitle`)}
        description={description}
        path={path}
        ogType="article"
        structuredData={{
          "@context": "https://schema.org",
          "@type": "AboutPage",
          name: title,
          description,
          url: `https://sanu.no${path}`,
          isPartOf: { "@type": "WebSite", name: "Sanu", url: "https://sanu.no" },
          about: { "@type": "Organization", name: "Sanu AS", url: "https://sanu.no" },
        }}
      />

      <div className="fixed top-0 left-0 right-0 z-50">
        <Header cartItemCount={totalItems} onCartClick={() => setCartOpen(true)} />
      </div>

      <main>
        <article className={`container py-10 sm:py-14 md:py-20 ${slug === "origin" ? "max-w-3xl" : "max-w-6xl"}`}>
          <button
            onClick={() => navigate("/")}
            className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t("about.back")}
          </button>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-foreground">
            {title}
          </h1>
          {lead && (
            <p className="mt-4 sm:mt-6 text-lg leading-relaxed text-muted-foreground">
              {lead}
            </p>
          )}
          {tKey === "ourCraft" && <OurCraftTimeline />}
          {tKey === "story" && <OurStory />}

          <nav className="mt-12 border-t border-border/50 pt-8" aria-label="Related pages">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              {(Object.entries(ABOUT_SLUG_TO_KEY) as [string, "story" | "ourCraft"][])
                .filter(([s]) => s !== slug)
                .map(([s, key], idx) => (
                  <Link
                    key={s}
                    to={`/om-oss/${s}`}
                    className="group inline-flex items-center gap-2 rounded-full border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground transition-all hover:border-accent hover:bg-accent/5"
                  >
                    <span>{t(`about.${key}.title`)}</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                ))}
            </div>
          </nav>
        </article>
      </main>

      <Footer
        email={email}
        submitting={submitting}
        onEmailChange={setEmail}
        onSubmit={handleNewsletter}
        onNavigate={(path) => navigate(path, { state: { scrollTo: "baby-produkter" } })}
        onScrollTo={(id) => navigate("/", { state: { scrollTo: id } })}
      />

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} onNavigate={(path) => navigate(path)} />
    </div>
  );
};

export default About;
