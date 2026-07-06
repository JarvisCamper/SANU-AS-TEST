import { cn } from "@/lib/utils";
import type { Product } from "@/lib/types";
import { getProductPrice, isProductDiscounted } from "@/lib/pricing";

type ProductPriceProps = {
  product: Product;
  quantity?: number;
  className?: string;
  originalClassName?: string;
  saleClassName?: string;
};

const ProductPrice = ({
  product,
  quantity = 1,
  className,
  originalClassName,
  saleClassName,
}: ProductPriceProps) => {
  const count = Math.max(quantity, 1);
  const originalPrice = product.price * count;
  const currentPrice = getProductPrice(product) * count;

  if (!isProductDiscounted(product)) {
    return <span className={className}>{originalPrice} kr</span>;
  }

  return (
    <span className={cn("inline-flex items-baseline gap-2", className)}>
      <span className={cn("text-muted-foreground line-through decoration-2", originalClassName)}>
        {originalPrice} kr
      </span>
      <span className={cn("font-black text-current", saleClassName)}>
        {currentPrice} kr
      </span>
    </span>
  );
};

export default ProductPrice;
