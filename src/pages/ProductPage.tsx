import { useEffect, useMemo, useState } from "react";
import { useCartDrawer } from "@/hooks/useCartDrawer";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import ProductModalV2 from "@/components/ProductModalV2";
import CartDrawer from "@/components/CartDrawer";
import { useProducts } from "@/hooks/useProducts";
import { getProductPrice } from "@/lib/pricing";
import { isSellable } from "@/lib/productStatus";
import { useCart } from "@/contexts/CartContext";
import NotFound from "./NotFound";
import { Product } from "@/lib/types";
import { getProductRouteSlug, normalizeProductSlug } from "@/lib/urls";

const ProductPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { data: allProducts, isLoading } = useProducts();
  const { addToCart, totalItems } = useCart();
  const [cartOpen, setCartOpen] = useCartDrawer();

  const { slugMap, idMap } = useMemo(() => {
    const s = new Map<string, Product>();
    const i = new Map<string, Product>();
    if (allProducts) {
      for (const p of allProducts) {
        if (p.slug) {
          s.set(p.slug, p);
          const normalized = normalizeProductSlug(p.slug);
          if (normalized && !s.has(normalized)) s.set(normalized, p);
        }
        i.set(String(p.id), p);
      }
    }
    return { slugMap: s, idMap: i };
  }, [allProducts]);

  const product = useMemo(() => {
    if (!slug) return undefined;
    const key = decodeURIComponent(slug);
    return slugMap.get(key) ?? idMap.get(key);
  }, [slug, slugMap, idMap]);

  useEffect(() => {
    if (!product || !slug) return;
    const canonicalSlug = getProductRouteSlug(product);
    if (!canonicalSlug) return;
    if (decodeURIComponent(slug) !== canonicalSlug) {
      navigate(`/produkt/${encodeURIComponent(canonicalSlug)}`, {
        replace: true,
        state: location.state,
      });
    }
  }, [product, slug, navigate, location.state]);

  const state = (location.state ?? {}) as { background?: Location };
  const isModalRoute = Boolean(state.background);

  const handleClose = () => {
    if (isModalRoute) navigate(-1);
    else navigate("/");
  };

  if (!isLoading && !product) {
    return <NotFound />;
  }

  const seoTitle = product
    ? `${product.name} - håndlaget kosedyr fra Sanu`
    : "Laster produkt...";
  const seoDescription = product
    ? product.description || `${product.name} - håndlaget i 100 % bomull.`
    : "Laster produktdetaljer";

  const productPath = product
    ? `/produkt/${encodeURIComponent(getProductRouteSlug(product))}`
    : "/";

  const structuredData = product
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        "@id": `https://sanu.no${productPath}#product`,
        name: product.name,
        description: product.description,
        image: [product.image_url],
        sku: product.slug ?? product.id,
        
        color: product.color || undefined,
        brand: { "@type": "Brand", name: "Sanu" },
        offers: {
          "@type": "Offer",
          price: product.price != null ? String(getProductPrice(product)) : undefined,
          priceCurrency: "NOK",
          availability:
            isSellable(product)
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          url: `https://sanu.no${productPath}`,
          seller: { "@type": "Organization", name: "Sanu AS" },
        },
      }
    : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEO
        title={seoTitle}
        description={seoDescription}
        path={productPath}
        image={product?.image_url || "/images/sanu-logo.png"}
        ogType="product"
        structuredData={structuredData}
      />
      <Header cartItemCount={totalItems} onCartClick={() => setCartOpen(true)} />
      <main className="flex-1">
        <ProductModalV2
          product={product ?? null}
          open={true}
          onClose={handleClose}
          onAddToCart={(p) => addToCart(p)}
          isLoading={isLoading}
        />
      </main>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} onNavigate={navigate}/>
    </div>
  );
};

export default ProductPage;
