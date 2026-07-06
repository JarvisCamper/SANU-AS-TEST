import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
} from "@/components/ui/dialog";
import {
	Tooltip,
	TooltipTrigger,
	TooltipContent,
} from "@/components/ui/tooltip";
import type { Product, ProductGroup } from "@/hooks/useProducts";
import { preloadOptimizedImage } from "@/lib/images";
import OptimizedImage from "@/components/ui/OptimizedImage";
import ProductPrice from "@/components/ProductPrice";
import { useCart } from "@/contexts/CartContext";
import { isComingSoon, isSellable } from "@/lib/productStatus";


const StockStamp = ({ product }: { product: Product }) => {
	const { t } = useTranslation();
	if (isComingSoon(product))
		return (
			<Badge className="absolute left-2 top-2 sm:left-3 sm:top-3 z-10 border border-orange-400 sm:border-2 bg-orange-50 px-2 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-sm font-bold text-orange-600 shadow-md dark:bg-orange-950/80 dark:text-orange-400 dark:border-orange-600">
				{t("products.comingSoon")}
			</Badge>
		);
	if ((product.stock ?? 0) === 0)
		return (
			<Badge className="absolute left-2 top-2 sm:left-3 sm:top-3 z-10 border border-orange-400 sm:border-2 bg-orange-50 px-2 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-sm font-bold text-orange-600 shadow-md dark:bg-orange-950/80 dark:text-orange-400 dark:border-orange-600">
				{t("products.outOfStock")}
			</Badge>
		);
	return null;
};

const VariantImagePicker = ({
	variants,
	activeIndex,
	onChange,
}: {
	variants: Product[];
	activeIndex: number;
	onChange: (i: number) => void;
}) => {
	const { t } = useTranslation();
	if (variants.length < 1) return null;
	const isSingle = variants.length === 1;
	return (
		<div className="mt-2 flex items-center gap-2">
			<span className="text-xs font-medium text-muted-foreground">
				{t("products.color")}
			</span>
			<div className="flex items-center gap-1.5">
				{variants.map((v, i) => (
					<Tooltip key={v.id}>
						<TooltipTrigger asChild>
							<button
								type="button"
								onClick={(e) => {
									e.stopPropagation();
									if (!isSingle) onChange(i);
								}}
								disabled={isSingle}
								className={`h-8 w-8 overflow-hidden rounded-md border bg-white shadow-sm transition-all ${
									i === activeIndex
										? "border-primary scale-110 ring-2 ring-primary/30"
										: "border-muted-foreground/30 hover:border-primary"
								} ${isSingle ? "cursor-default" : ""}`}
							>
								<OptimizedImage
									src={v.image_url}
									alt={`${v.name} – Sanu håndlaget kosedyr`}
									className="h-full w-full object-contain p-0.5"
									loading="lazy"
									width={64}
									height={64}
									sizes="32px"
								/>
							</button>
						</TooltipTrigger>
						<TooltipContent
							className="rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-background shadow-lg border-0"
							side="top"
							sideOffset={8}
						>
							{v.color ?? `${t("products.variantFallback")} ${i + 1}`}
						</TooltipContent>
					</Tooltip>
				))}
			</div>
		</div>
	);
};

export const ProductGroupCard = ({
	group,
	onAddToCart,
	onViewDetails,
	index = 0,
}: {
	group: ProductGroup;
	onAddToCart: (product: Product) => void;
	onViewDetails: (product: Product) => void;
	index?: number;
}) => {
	const { t, i18n } = useTranslation();
	const firstInStockIdx = useMemo(() => {
		const i = group.variants.findIndex((v) => isSellable(v));
		return i === -1 ? 0 : i;
	}, [group.variants]);
	const [activeIdx, setActiveIdx] = useState(firstInStockIdx);
	const [pickerOpen, setPickerOpen] = useState(false);
	const { openVariantPicker } = useCart();
	const product = group.variants[activeIdx];
	const locale = (
		i18n.language?.toLowerCase().startsWith("en") ? "en" : "no"
	) as "en" | "no";
	const localized = {
		name: (locale === "en" && product.name_en?.trim()) || product.name,
		tagline: (locale === "en" && product.tagline_en?.trim()) || product.tagline,
		description:
			(locale === "en" && product.description_en?.trim()) ||
			product.description,
	};

	const handleOpenDetails = (variant?: Product) => {
		if (variant) {
			onViewDetails(variant);
			return;
		}
		if (group.variants.length > 2) {
			setPickerOpen(true);
			return;
		}
		onViewDetails(product);
	};

	const handleAddClick = () => {
		if (group.variants.length > 1) {
			openVariantPicker(group, product);
			return;
		}
		onAddToCart(product);
	};


	const preloadVariantImages = () => {
		group.variants.forEach((variant) => {
			preloadOptimizedImage(variant.image_url, {
				width: 1000,
				height: 1000,
				quality: 76,
				format: "webp",
				resize: "contain",
			});
		});
	};

	return (
		<motion.div
			initial={{ opacity: 0, y: 16 }}
			whileInView={{ opacity: 1, y: 0 }}
			viewport={{ once: true, margin: "-40px" }}
			transition={{ duration: 0.4, delay: index * 0.06 }}
		>
			<Card
				className="group relative cursor-pointer overflow-hidden border-border/50 transition-all duration-300 hover:shadow-xl hover:-translate-y-0.5 h-full flex flex-col"
				onClick={() => handleOpenDetails()}
				onMouseEnter={preloadVariantImages}
				onFocus={preloadVariantImages}
			>
				<div className="relative aspect-square overflow-hidden">
					{group.variants.map((variant, idx) => (
						<OptimizedImage
							key={variant.id}
							src={variant.image_url}
							alt={`${variant.name} – Sanu håndlaget kosedyr`}
							className={`absolute inset-0 h-full w-full object-cover transition-all duration-300 group-hover:scale-105 ${
								idx === activeIdx
									? "opacity-100 z-10"
									: "opacity-0 z-0 pointer-events-none"
							}`}
							loading={idx === activeIdx ? "eager" : "lazy"}
							width={600}
							height={600}
							sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
							draggable={false}
						/>
					))}

					{group.variants.length > 1 && (
						<>
							<button
								onClick={(e) => {
									e.stopPropagation();
									setActiveIdx((s) => (s - 1 + group.variants.length) % group.variants.length);
								}}
								aria-label={t("products.prevColor")}
								className="absolute left-3 top-1/2 -translate-y-1/2 z-30 flex h-7 w-7 md:h-10 md:w-10 items-center justify-center rounded-full bg-white/80 text-gray-700 shadow-md ring-1 ring-black/10 backdrop-blur-sm dark:bg-black/50 dark:text-gray-200 transition-all hover:scale-105"
							>
								<ChevronLeft className="h-3 w-3 md:h-5 md:w-5" />
							</button>

							<button
								onClick={(e) => {
									e.stopPropagation();
									setActiveIdx((s) => (s + 1) % group.variants.length);
								}}
								aria-label={t("products.nextColor")}
								className="absolute right-3 top-1/2 -translate-y-1/2 z-30 flex h-7 w-7 md:h-10 md:w-10 items-center justify-center rounded-full bg-white/80 text-gray-700 shadow-md ring-1 ring-black/10 backdrop-blur-sm dark:bg-black/50 dark:text-gray-200 transition-all hover:scale-105"
							>
								<ChevronRight className="h-3 w-3 md:h-5 md:w-5" />
							</button>
						</>
					)}
					<StockStamp product={product} />
					{product.is_bestseller && isSellable(product) && (
						<Badge className="absolute right-3 top-3 bg-accent text-accent-foreground shadow z-10">
							{t("products.bestseller")}
						</Badge>
					)}
				</div>

				<CardContent className="p-4 sm:p-5 flex flex-col flex-1 gap-2">
					<h3 className="text-md sm:text-base font-bold leading-snug">
						{localized.name}
					</h3>
					{localized.tagline && (
						<p className="text-[11px] sm:text-xs font-medium text-gray-500 line-clamp-1">
							{localized.tagline}
						</p>
					)}
					<button
						type="button"
						className="self-start text-xs font-semibold text-primary underline-offset-4 transition hover:text-foreground hover:underline"
						onClick={(e) => {
							e.stopPropagation();
							onViewDetails(product);
						}}
					>
						{t("products.readMore")}
					</button>
					<VariantImagePicker
						variants={group.variants}
						activeIndex={activeIdx}
						onChange={setActiveIdx}
					/>
					<div className="mt-auto pt-3 flex flex-col md:flex-row items-center gap-2">
						<ProductPrice product={product} className="text-base sm:text-lg font-black" />
						<div className="md:ml-auto">
							{isSellable(product) ? (
								<Button
									size="sm"
									className="h-8 sm:h-9 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 text-[11px] sm:text-xs px-4 sm:px-5"
									onClick={(e) => {
										e.stopPropagation();
										handleAddClick();
									}}
								>
									<ShoppingBag className="w-5 h-5 sm:w-4 sm:h-4 mr-0.5 sm:mr-1" />
									<span className="font-bold">
										{t("products.addToCart")}
									</span>
								</Button>
							) : isComingSoon(product) ? (
								<Button
									size="sm"
									variant="outline"
									disabled
									className="h-8 sm:h-9 rounded-full border-2 border-orange-400 text-orange-600 font-bold text-[11px] sm:text-xs px-4 sm:px-5"
								>
									{t("products.comingSoon")}
								</Button>
							) : (
								<Button
									size="sm"
									variant="outline"
									className="h-8 sm:h-9 rounded-full border-2 border-orange-400 text-orange-600 font-bold hover:bg-orange-50 dark:text-orange-400 dark:hover:bg-orange-950/40 text-[11px] sm:text-xs px-4 sm:px-5"
									onClick={(e) => {
										e.stopPropagation();
										onViewDetails(product);
									}}
								>
									{t("products.waitlist")}
								</Button>
							)}
						</div>
					</div>
				</CardContent>
			</Card>

			<Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
				<DialogContent className="max-w-sm">
					<DialogHeader>
						<DialogTitle>
							{t("products.pickColorTitle")}
						</DialogTitle>
						<DialogDescription>
							{t("products.pickColorDescription")}
						</DialogDescription>
					</DialogHeader>
					<div className="grid grid-cols-2 gap-3 pt-2">
						{group.variants.map((v) => {
							const comingSoon = isComingSoon(v);
							const outOfStock = !comingSoon && (v.stock ?? 0) <= 0;
							return (
								<button
									key={v.id}
									type="button"
									onClick={() => {
										setPickerOpen(false);
										onViewDetails(v);
									}}
									className="flex items-center gap-3 rounded-lg border border-border p-3 text-left transition hover:border-primary hover:bg-muted/50"
								>
									<span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border bg-white shadow-sm">
										<OptimizedImage
											src={v.image_url}
											alt={`${v.name} – Sanu håndlaget kosedyr`}
											className="h-full w-full object-contain p-1"
											loading="lazy"
											width={96}
											height={96}
											sizes="48px"
										/>
									</span>
									<span className="flex flex-col min-w-0">
										<span className="text-sm font-semibold truncate">
											{v.color || t("products.variantFallback")}
										</span>
										<span
											className={`text-[11px] font-medium ${
												comingSoon || outOfStock ? "text-orange-600" : "text-muted-foreground"
											}`}
										>
											{comingSoon
											? t("products.comingSoon")
											: outOfStock
												? t("products.outOfStock")
												: t("products.inStock")}
										</span>
									</span>
								</button>
							);
						})}
					</div>
				</DialogContent>
			</Dialog>
		</motion.div>
	);
};
