//no need to refactor

import { useState } from "react";
import { useProducts } from "@/hooks/useProducts";
import { useCart } from "@/contexts/CartContext";
import ProductList from "@/components/ProductList";
import ProductModalV2 from "@/components/ProductModalV2";
import type { Product } from "@/lib/types";

const AvailableItemsList = () => {
  const { data: products, isLoading } = useProducts();
  const { addToCart } = useCart();
  const [selected, setSelected] = useState<Product | null>(null);

  return (
    <>
      <ProductList
        products={products ?? []}
        isLoading={isLoading}
        onViewDetails={(p) => setSelected(p)}
        onAddToCart={(p) => addToCart(p)}
      />
      <ProductModalV2
        product={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        onAddToCart={(p) => addToCart(p)}
        isLoading={isLoading}
      />
    </>
  );
};

export default AvailableItemsList;
