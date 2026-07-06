import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import * as LucideIcons from "lucide-react";
import { Package, ChevronRight, LayoutGrid, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Tooltip,
	TooltipTrigger,
	TooltipContent,
} from "@/components/ui/tooltip";
import { ProductGridProps } from "@/lib/interface";
import { isSellable } from "@/lib/productStatus";
import { ProductGroupCard } from "./ProductGroupCard";

const renderIcon = (name?: string, className = "h-5 w-5") => {
	const Icon =
		(name && (LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>>)[name]) || Package;
	return <Icon className={className} aria-hidden />;
};		

const ProductGrid = ({
	id,
	collections,
	onAddToCart,
	onViewDetails,
	previewCount = 6,
	showSeeAll = true,
}: ProductGridProps) => {
	const { t } = useTranslation();
	const navigate = useNavigate();

	useEffect(() => {
		const handler = (e: Event) => {
			const ev = e as CustomEvent<{ id?: string }>;
			if (ev?.detail?.id && ev.detail.id !== id) return;
			navigate("/produkter");
		};
		document.addEventListener("openSeeAll", handler as EventListener);
		return () =>
			document.removeEventListener("openSeeAll", handler as EventListener);
	}, [id, navigate]);

	if (collections.length === 0) return null;

	const goToAllProducts = () => navigate("/produkter");
	const populatedCollections = collections.filter((col) => col.groups.length > 0);
	const firstEmptyCollection = collections.find(
		(col) =>
			col.groups.length === 0 &&
			!populatedCollections.some(
				(populated) => populated.collection === col.collection,
			),
	);
	const visibleCollections = firstEmptyCollection
		? [...populatedCollections, firstEmptyCollection]
		: populatedCollections;
	return (
		<section className="py-4 sm:py-6 md:py-8 snap-start">
			<div className="container">
				<div id={id} className="scroll-mt-24 md:scroll-mt-28" aria-hidden="true" />

				<div className="flex flex-col gap-10 sm:gap-14 md:gap-16">
					{visibleCollections.map((col) => {
						const colPreviewGroups = col.groups.slice(0, previewCount);
						const isComingSoon = col.groups.length === 0;
						const colAvailableCount = col.groups.reduce(
							(n, g) => n + g.variants.filter((v) => isSellable(v)).length,
							0,
						);
						const visibleAvailableCount = colPreviewGroups.reduce(
							(n, g) => n + g.variants.filter((v) => isSellable(v)).length,
							0,
						);
						const hiddenAvailableCount = Math.max(
							0,
							colAvailableCount - visibleAvailableCount,
						);

						return (
							<div key={col.collection}>
								<div className="flex items-center justify-between mb-4 sm:mb-5">
									<h2 className="inline-flex items-center gap-2 text-lg sm:text-xl md:text-2xl font-bold text-foreground">
										{renderIcon(col.icon)}
										{col.label}
									</h2>
									{showSeeAll && !isComingSoon && (
										<Tooltip>
											<TooltipTrigger asChild>
												<Button
													variant="ghost"
													size="sm"
													className="gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground"
													onClick={goToAllProducts}
												>
													<LayoutGrid className="h-4 w-4" />
													{t("products.showAll")}
													<ChevronRight className="h-3.5 w-3.5" />
												</Button>
											</TooltipTrigger>
											<TooltipContent
												className="rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-background shadow-lg border-0"
												side="bottom"
												sideOffset={8}
											>
												{t("products.browseAllInCollection", {
													collection: col.label,
												})}
											</TooltipContent>
										</Tooltip>
									)}
								</div>

								<div className="relative">
									{isComingSoon ? (
										<div className="grid grid-cols-1">
											<div className="group relative flex min-h-[9rem] w-full items-center justify-center overflow-hidden py-5 text-center sm:min-h-[10rem] sm:py-6 md:min-h-[11rem]">
												<div className="pointer-events-none absolute left-[20%] top-[24%] h-2.5 w-2.5 rounded-full bg-accent/80 transition group-hover:-translate-y-1 sm:h-3 sm:w-3" />
												<div className="pointer-events-none absolute right-[22%] top-[30%] h-3 w-3 rounded-full bg-primary/25 transition group-hover:translate-y-1 sm:h-4 sm:w-4" />
												<div className="pointer-events-none absolute bottom-[25%] left-[28%] h-3.5 w-3.5 rounded-full bg-accent/30 transition group-hover:translate-x-1 sm:h-5 sm:w-5" />
												<div className="relative mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-background/50 text-primary ring-1 ring-primary/15 transition group-hover:scale-105 sm:h-16 sm:w-16">
													<Sparkles className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden />
													<span className="absolute -right-0.5 top-1.5 h-3.5 w-3.5 rounded-full bg-accent sm:h-4 sm:w-4" />
													<span className="absolute -bottom-0.5 left-2.5 h-3 w-3 rounded-full bg-primary/30" />
												</div>
												<div>
													<p className="text-base font-black text-foreground sm:text-lg">
														{t("products.comingSoon")}
													</p>
													<p className="mt-1 max-w-[17rem] text-xs leading-relaxed text-muted-foreground sm:max-w-sm sm:text-sm">
														{t("products.comingSoonBody")}
													</p>
												</div>
											</div>
										</div>
									) : (
										<div className="grid gap-3 sm:gap-6 md:gap-8 lg:gap-10 grid-cols-2 lg:grid-cols-3">
											{colPreviewGroups.map((group, i) => (
												<ProductGroupCard
													key={group.groupKey}
													group={group}
													onAddToCart={onAddToCart}
													onViewDetails={onViewDetails}
													index={i}
												/>
											))}
										</div>
									)}

									{hiddenAvailableCount > 0 && showSeeAll && !isComingSoon && (
										<div className="relative mt-0">
											<div className="pointer-events-none absolute -top-24 left-0 right-0 h-24 bg-gradient-to-b from-transparent to-background/80" />
											<div className="flex flex-col items-center gap-2 pt-2 pb-1">
												<p className="text-sm text-muted-foreground">
													{t("products.moreProductsInCollection", {
														count: hiddenAvailableCount,
														collection: col.label,
													})}
												</p>
												<Button
													variant="outline"
													className="rounded-full gap-2 font-semibold border-2"
													onClick={goToAllProducts}
												>
													<LayoutGrid className="h-4 w-4" />
													{t("products.showAll")} {col.label}
													<ChevronRight className="h-4 w-4" />
												</Button>
											</div>
										</div>
									)}
								</div>
							</div>
						);
					})}
				</div>
			</div>
		</section>
	);
};

export default ProductGrid;
