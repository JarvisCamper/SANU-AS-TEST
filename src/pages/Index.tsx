import { useState, useEffect, useCallback, useMemo } from "react";
import { useCartDrawer } from "@/hooks/useCartDrawer";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Header from "@/components/Header";
import SEO from "@/components/SEO";
import WelcomeBanner from "@/components/WelcomeBanner";
// import NewsletterPopup from "@/components/NewsletterPopup";
import Hero from "@/components/Hero";
import HeroCarousel from "@/components/HeroCarousel";
import SectionSeparator from "@/components/SectionSeparator";
// import TrustBar from "@/components/TrustBar";
import ProductGrid from "@/components/ProductGrid";
// import BrandStrip from "@/components/BrandStrip";
import Footer from "@/components/Footer";
import PageSections from "@/components/PageSections";
import CookieConsent from "@/components/CookieConsent";
import CartDrawer from "@/components/CartDrawer";
import { useCart } from "@/contexts/CartContext";
import {
	useProducts,
	groupProducts,
	groupByCollection,
} from "@/hooks/useProducts";
import { useCollections } from "@/hooks/useCollections";
import { Product } from "@/lib/types";
import ProductSkeleton from "@/components/ProductSkeleton";
import { getProductRouteSlug, PATH_TO_SECTION, ROUTES } from "@/lib/urls";
import { useNewsletter } from "@/hooks/useNewsletter";

const Index = () => {
	const { t, i18n } = useTranslation();
	const { data: collections } = useCollections();
	const { addToCart, totalItems } = useCart();

	// Single source of truth for products - reduce over-fetching
	const {
		data: allProducts,
		isLoading: allLoading,
		error: productsError,
		refetch: refetchProducts,
	} = useProducts();

	const [cartOpen, setCartOpen] = useCartDrawer();
	const navigate = useNavigate();
	const location = useLocation();
	const preserveScroll = (location.state as { preserveScroll?: boolean } | null)?.preserveScroll;
	const { email, setEmail, submitting, handleNewsletter } = useNewsletter(t);

	const getScrollOffset = (targetId?: string) => {
		if (targetId === "baby-produkter" || targetId === "hunde-produkter") return 140;
		return 80;
	};

	// Category was removed — all published products are shown in the baby
	// section. The dog section is kept as a placeholder ("coming soon" UI).
	const babyProducts = allProducts;
	const dogProducts: typeof allProducts = allProducts ? [] : undefined;

	const babyLoading = allLoading && !babyProducts;
	const dogLoading = allLoading && !dogProducts;
	const isDogProductsRoute = location.pathname === "/hunde-produkter";
	const hasDogProducts = (dogProducts?.length ?? 0) > 0;
	const shouldShowDogProducts = dogLoading || hasDogProducts || isDogProductsRoute;

	useEffect(() => {
		if (!allProducts) return;
		if (preserveScroll) return;

		const targetId =
			(location.state as { scrollTo?: string } | null)?.scrollTo ||
			PATH_TO_SECTION[location.pathname];

		if (!targetId) return;

		let attempts = 0;

		const scroll = () => {
			const el = document.getElementById(targetId);

			if (!el) {
				attempts++;

				if (attempts < 20) {
					requestAnimationFrame(scroll);
				}

				return;
			}

			const top =
				el.getBoundingClientRect().top +
				window.scrollY -
				getScrollOffset(targetId);

			window.scrollTo({
				top,
				behavior: "smooth",
			});

			// cleanup URL state after scroll
			window.history.replaceState({}, "", location.pathname);
		};

		requestAnimationFrame(scroll);
	}, [location.pathname, location.state, allProducts, preserveScroll]);

	useEffect(() => {
		if (!allProducts) return;
		if (preserveScroll) return;

		const sectionId = PATH_TO_SECTION[location.pathname];

		if (!sectionId) return;

		const el = document.getElementById(sectionId);

		if (!el) return;

		requestAnimationFrame(() => {
			const top =
				el.getBoundingClientRect().top +
				window.scrollY -
				getScrollOffset(sectionId);

			window.scrollTo({
				top,
				behavior: "smooth",
			});
		});
	}, [location.pathname, allProducts, preserveScroll]);

	useEffect(() => {
		const targetId = (location.state as { scrollTo?: string } | null)?.scrollTo;

		if (!targetId || !allProducts) return;
		if (preserveScroll) return;

		const el = document.getElementById(targetId);

		if (!el) return;

		requestAnimationFrame(() => {
			const top =
				el.getBoundingClientRect().top +
				window.scrollY -
				getScrollOffset(targetId);

			window.scrollTo({
				top,
				behavior: "smooth",
			});
		});
	}, [location.state, allProducts, preserveScroll]);

	const handleViewDetails = useCallback(
		(p: Product) => {
			const slugOrId = getProductRouteSlug(p);
			navigate(ROUTES.product(slugOrId), {
				state: { background: location },
			});
		},
		[navigate, location],
	);

	// Modal handling moved to route-level `/product/:slug` to separate UI state
	// from routing. Index no longer controls modal open/close.

	// Memoize grouping to avoid expensive recomputation on every render
	const babyCollections = useMemo(() => {
		return babyProducts
			? groupByCollection(
					groupProducts(babyProducts),
					collections,
					i18n.language,
				)
			: [];
	}, [babyProducts, collections, i18n.language]);

	const dogCollections = useMemo(() => {
		return dogProducts
			? groupByCollection(
					groupProducts(dogProducts),
					collections,
					i18n.language,
				)
			: [];
	}, [dogProducts, collections, i18n.language]);

	const seoPath =
		location.pathname === "/baby-produkter" ||
		location.pathname === "/hunde-produkter"
			? location.pathname
			: "/";
	const seoTitle =
		seoPath === "/baby-produkter"
			? "Håndlagde kosedyr for barn | Sanu Norway"
			: seoPath === "/hunde-produkter"
				? "Håndlagde produkter for hund | Sanu Norway"
				: "Sanu Norway — Håndlagde kosedyr i 100 % bomull";
	const seoDescription =
		seoPath === "/hunde-produkter"
			? "Utforsk kommende håndlagde Sanu-produkter for hund. Laget med samme omtanke for naturlige materialer, kvalitet og trygghet."
			: "Sanu lager trygge, håndlagde kosedyr i 100 % bomull. Mikroplastfrie soft toys fra Nepal, laget med kjærlighet av dyktige kvinner.";
	const seoStructured = [
		{
			"@context": "https://schema.org",
			"@type": "WebPage",
			name: seoTitle,
			description: seoDescription,
			url: `https://sanu.no${seoPath}`,
			isPartOf: { "@id": "https://sanu.no/#website" },
		},
		{
			"@context": "https://schema.org",
			"@type": "Organization",
			"@id": "https://sanu.no/#organization",
			name: "Sanu AS",
			url: "https://sanu.no/",
			logo: "https://sanu.no/images/sanu-logo.png",
			image: "https://sanu.no/images/sanu-logo.png",
			sameAs: ["https://www.instagram.com/sanu.nor?utm_source=ig_web_button_share_sheet&igsh=ZDNlZDc0MzIxNw=="],
		},
	];

	return (
		<div className="min-h-screen bg-background overflow-x-hidden pt-16 md:pt-20">
			{productsError && (
				<div className="container py-20 text-center">
					<h2 className="text-2xl font-bold">Kunne ikke laste produkter</h2>
					<p className="mt-2 text-muted-foreground">
						Det oppstod en feil ved lasting av produktene.
					</p>
					<div className="mt-4">
						<button
							onClick={() => refetchProducts()}
							className="rounded-full bg-primary px-6 py-3 text-white"
						>
							Prøv igjen
						</button>
					</div>
				</div>
			)}

			<SEO
				title={seoTitle}
				description={seoDescription}
				path={seoPath}
				image="/images/sanu-logo.png"
				ogType={"website"}
				structuredData={seoStructured}
			/>

			<div className="fixed top-0 left-0 right-0 z-50">
				<Header
					cartItemCount={totalItems}
					onCartClick={() => setCartOpen(true)}
				/>
				<WelcomeBanner />
			</div>
			<main className="snap-y snap-mandatory scroll-smooth">
				<div className="bg-plaid-soft">
					<HeroCarousel id="home-mobile" />
					<div className="hidden md:block">
						<Hero
							id="home"
							noBg
							onViewDetails={handleViewDetails}
							onViewAll={() =>
								document.dispatchEvent(
									new CustomEvent("openSeeAll", {
										detail: { id: "baby-produkter" },
									}),
								)
							}
						/>
					</div>

					<SectionSeparator />

					{babyLoading ? (
						<ProductSkeleton />
					) : (
						<ProductGrid
							id="baby-produkter"
							collections={babyCollections}
							onAddToCart={addToCart}
							onViewDetails={handleViewDetails}
						/>
					)}
				</div>

				{shouldShowDogProducts && (
					<div className="bg-plaid-soft">
						{dogLoading ? (
							<ProductSkeleton />
						) : (
							<ProductGrid
								id="hunde-produkter"
								collections={dogCollections}
								onAddToCart={addToCart}
								onViewDetails={handleViewDetails}
							/>
						)}
						{/* <TrustBar /> */}
						{/* <BrandStrip /> */}
					</div>
				)}

				<PageSections />
			</main>

			<Footer
				email={email}
				submitting={submitting}
				onEmailChange={setEmail}
				onSubmit={handleNewsletter}
				onNavigate={navigate}
				onScrollTo={(id) => {
					window.scrollTo({ top: 0, behavior: "instant" });
					setTimeout(() => {
						const el = document.getElementById(id);
						if (el) el.scrollIntoView({ behavior: "smooth" });
					}, 150);
				}}
			/>
			<CookieConsent />
			{/* <NewsletterPopup /> */}
			<CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} onNavigate={navigate} />
		</div>
	);
};

export default Index;
