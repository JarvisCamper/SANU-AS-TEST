import { Skeleton } from "./ui/skeleton";

const ProductSkeleton = () => (
    <section className="py-16 md:py-24">
        <div className="container">
            <Skeleton className="mx-auto mb-10 h-10 w-48" />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }, (_value, idx) => idx + 1).map((i) => (
                    <div key={i} className="space-y-4">
                        <Skeleton className="aspect-square w-full rounded-lg" />
                        <Skeleton className="h-6 w-3/4" />
                        <Skeleton className="h-4 w-full" />
                    </div>
                ))}
            </div>
        </div>
    </section>
);

export default ProductSkeleton;