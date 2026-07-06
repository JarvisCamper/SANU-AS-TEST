import { useState } from "react";
import { useCartDrawer } from "@/hooks/useCartDrawer";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import CartDrawer from "@/components/CartDrawer";
import { useCart } from "@/contexts/CartContext";
import NotFound from "./NotFound";
import { POLICY_SLUG_TO_KEY } from "@/lib/urls";
import { useNewsletter } from "@/hooks/useNewsletter";

type PolicySection = {
  heading: string;
  body: string | string[];
  bullets?: string[];
  afterBullets?: string[];
};

const Policy = () => {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { totalItems } = useCart();
  const [cartOpen, setCartOpen] = useCartDrawer();
  const { email, setEmail, submitting, handleNewsletter } = useNewsletter(t);

  const labelKey = slug ? POLICY_SLUG_TO_KEY[slug] : undefined;
  if (!labelKey) return <NotFound />;

  const title = t(`footer.policyLinks.${labelKey}`);
  const sections = t(`policies.${labelKey}.sections`, { returnObjects: true }) as PolicySection[] | string;
  const effectiveDate = t(`policies.${labelKey}.effectiveDate`, { defaultValue: "" });
  const hasSections = Array.isArray(sections);

  const POLICY_DESCRIPTIONS: Record<string, string> = {
    shippingPolicy:
      "Slik sender Sanu kosedyr i Norge: fraktpriser, leveringstid og gratis frakt ved kjøp av tre eller flere dyr.",
    returnRefundPolicy:
      "14 dagers angrerett, retur av skadede varer og slik refunderer vi Sanu-bestillinger trygt og raskt.",
    paymentPolicy:
      "Sanu aksepterer Vipps. Les om sikker betaling, prisinformasjon i NOK og hva som skjer ved avviste betalinger.",
    termsConditions:
      "Vilkår og betingelser for kjøp hos Sanu AS i Norge: bruk av nettsiden, personvern, priser, ansvar og gjeldende lov.",
  };
  const description = POLICY_DESCRIPTIONS[labelKey] ?? `${title} fra Sanu AS — les hele retningslinjen.`;

  return (
    <div className="min-h-screen bg-background pt-16 md:pt-20">
      <SEO
        title={`${title} - Sanu`}
        description={description}
        path={`/retningslinjer/${slug}`}
        image="/images/sanu-logo.png"
        ogType="article"
        structuredData={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: `${title} - Sanu`,
          description,
          url: `https://sanu.no/retningslinjer/${slug}`,
          isPartOf: { "@id": "https://sanu.no/#website" },
          publisher: { "@id": "https://sanu.no/#organization" },
        }}
      />

      <div className="fixed top-0 left-0 right-0 z-50">
        <Header cartItemCount={totalItems} onCartClick={() => setCartOpen(true)} />
      </div>

      <main>
        <article className="container max-w-5xl py-10 sm:py-14 md:py-20">
          <button
            onClick={() => navigate("/")}
            className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t("about.back")}
          </button>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-foreground">{title}</h1>
          {effectiveDate && (
            <p className="mt-4 text-sm font-semibold text-muted-foreground">{effectiveDate}</p>
          )}

          {hasSections ? (
            <div className="mt-8 space-y-8">
              {sections.map((section) => (
                <section key={section.heading} className="space-y-3">
                  <h2 className="text-xl font-black text-foreground">{section.heading}</h2>
                  {(Array.isArray(section.body) ? section.body : [section.body]).map((paragraph) => (
                    <p key={paragraph} className="text-base leading-relaxed text-muted-foreground">
                      {paragraph}
                    </p>
                  ))}
                  {section.bullets && (
                    <ul className="list-disc space-y-2 pl-5 text-base leading-relaxed text-muted-foreground">
                      {section.bullets.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                  {section.afterBullets?.map((paragraph) => (
                    <p key={paragraph} className="text-base leading-relaxed text-muted-foreground">
                      {paragraph}
                    </p>
                  ))}
                </section>
              ))}
            </div>
          ) : (
            <p className="mt-6 text-base leading-relaxed text-muted-foreground">—</p>
          )}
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

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} onNavigate={navigate}/>
    </div>
  );
};

export default Policy;
