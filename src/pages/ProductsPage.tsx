import { useState } from "react";
import { useCartDrawer } from "@/hooks/useCartDrawer";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import Header from "@/components/Header";
import SEO from "@/components/SEO";
import Footer from "@/components/Footer";
import CartDrawer from "@/components/CartDrawer";
import ProductList from "@/components/ProductList";
import ProductModalV2 from "@/components/ProductModalV2";
import { useCart } from "@/contexts/CartContext";
import { useProducts } from "@/hooks/useProducts";
import type { Product } from "@/lib/types";
import { useNewsletter } from "@/hooks/useNewsletter";
import { getProductRouteSlug } from "@/lib/urls";

const ProductsPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { addToCart, totalItems } = useCart();
  const [cartOpen, setCartOpen] = useCartDrawer();
  const [selected, setSelected] = useState<Product | null>(null);
  const { email, setEmail, submitting, handleNewsletter } = useNewsletter(t);

  const { data: allProducts, isLoading, error } = useProducts();
  const filteredProducts = allProducts ?? [];
  const totalCount = filteredProducts.length;

  return (
    <div className="min-h-screen bg-background pt-16 md:pt-20">
      <SEO
        title={t("productsPage.seoTitle")}
        description={t("productsPage.seoDescription")}
        path="/produkter"
        ogType="website"
        structuredData={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: t("productsPage.title"),
          description: t("productsPage.seoDescription"),
          url: "https://sanu.no/produkter",
          isPartOf: { "@type": "WebSite", name: "Sanu", url: "https://sanu.no" },
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: totalCount,
            itemListElement: filteredProducts.slice(0, 30).map((p, idx) => ({
              "@type": "ListItem",
              position: idx + 1,
              url: `https://sanu.no/produkt/${encodeURIComponent(
                getProductRouteSlug(p),
              )}`,
              name: p.name,
            })),
          },
        }}
      />

      <div className="fixed top-0 left-0 right-0 z-50">
        <Header cartItemCount={totalItems} onCartClick={() => setCartOpen(true)} />
      </div>

      <main>
        <div className="container pt-4 sm:pt-6 md:pt-8">
          <button
            onClick={() => navigate("/")}
            className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t("productsPage.back")}
          </button>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-foreground">
            {t("productsPage.title")}
          </h1>
          <p className="mt-2 text-base sm:text-lg text-muted-foreground">
            {t("productsPage.subtitle")}
          </p>
          {totalCount > 0 && (
            <p className="mt-1 text-sm text-muted-foreground">
              {t("productsPage.totalCount", { count: totalCount })}
            </p>
          )}
        </div>

        {error && (
          <div className="container py-10 text-center text-destructive">
            {String(error)}
          </div>
        )}

        <ProductList
          products={filteredProducts}
          isLoading={isLoading}
          onViewDetails={(p) => setSelected(p)}
          onAddToCart={(p) => addToCart(p)}
        />
      </main>

      <ProductModalV2
        product={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        onAddToCart={(p) => addToCart(p)}
        isLoading={isLoading}
      />

      <Footer
        email={email}
        submitting={submitting}
        onEmailChange={setEmail}
        onSubmit={handleNewsletter}
        onNavigate={(path) => navigate(path, { state: { scrollTo: "baby-produkter" } })}
        onScrollTo={(id) => {
          window.scrollTo({ top: 0, behavior: "instant" });
          setTimeout(() => {
            const el = document.getElementById(id);
            if (el) el.scrollIntoView({ behavior: "smooth" });
          }, 150);
        }}
      />

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} onNavigate={navigate} />
    </div>
  );
};

export default ProductsPage;
