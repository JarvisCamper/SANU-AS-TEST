// reafctored

import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ShoppingCart, Menu, Instagram, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import LanguageToggle from "@/components/LanguageToggle";
import { ROUTES } from "@/lib/urls";
import { HeaderProps } from "@/lib/interface";
import { useHeaderState } from "@/hooks/use-headerState";
import { ABOUT_NAV_ITEMS } from "@/lib/constants";
import { useScrollNavigation } from "@/hooks/use-scrollTo";
import OptimizedImage from "@/components/ui/OptimizedImage";

const Header = ({
	cartItemCount,
	onCartClick,
	onNavigate: onNavigateProp,
}: HeaderProps) => {
	const navigate = useNavigate();
	const onNavigate = onNavigateProp ?? ((path: string) => navigate(path));

	const { t } = useTranslation();
	const {
		scrolled,
		mobileOpen,
		setMobileOpen,
		homeActive,
		productsActive,
		aboutActive,
		location,
	} = useHeaderState();

	const { scrollTo } = useScrollNavigation({ setMobileOpen });

	return (
		<header className="w-full transition-all duration-300 border-b border-border bg-background/95 shadow-sm backdrop-blur-md">
			<div
				className={`container flex items-center justify-between transition-all duration-300 ${
					scrolled ? "h-12 sm:h-14" : "h-16 sm:h-18 md:h-20"
				}`}
			>
				<div className="flex items-center gap-2">
					<Link
						to="/"
						onClick={(e) => {
							setMobileOpen(false);
							if (location.pathname === "/") {
								e.preventDefault();
								window.scrollTo({ top: 0, behavior: "smooth" });
							}
						}}
						className="flex items-center gap-1"
					>
						<OptimizedImage
							src="/images/sanu-logo.png"
							alt="Sanu - Small Hands. Big Smiles."
							className={`w-auto object-contain shrink-0 transition-all duration-300 ${
								scrolled ? "h-8 sm:h-9" : "h-9 sm:h-10 md:h-12"
							}`}
							loading="eager"
							fetchPriority="high"
							width={160}
							height={64}
						/>
					</Link>
					<a
						href="https://www.instagram.com/sanu.nor?utm_source=ig_web_button_share_sheet&igsh=ZDNlZDc0MzIxNw=="
						target="_blank"
						rel="noopener noreferrer"
						aria-label={t("header.instagramAria")}
						className="text-foreground/60 transition hover:text-foreground"
					>
						<Instagram className="h-5 w-5" />
					</a>
				</div>

				<nav className="hidden items-center gap-8 md:flex">
					<button
						onClick={() => scrollTo("home")}
						className={`text-sm font-semibold transition px-2 py-1 rounded-md ${
							homeActive
								? "text-sky-600"
								: "text-foreground/70 hover:text-foreground"
						}`}
					>
						{t("header.nav.home", "Hjem")}
					</button>

					<button
						onClick={() => scrollTo("baby-produkter")}
						className={`text-sm font-semibold transition px-2 py-1 rounded-md ${
							productsActive
								? "text-sky-600"
								: "text-foreground/70 hover:text-foreground"
						}`}
						aria-current={
							location.pathname === "/baby-produkter" ? "page" : undefined
						}
					>
						{t("header.nav.products")}
					</button>

					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<button
								className={`inline-flex items-center gap-1 text-sm font-semibold transition px-2 py-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
									aboutActive
										? "text-sky-600"
										: "text-foreground/70 hover:text-foreground"
								}`}
								aria-current={
									location.pathname.startsWith("/om-oss") ? "page" : undefined
								}
							>
								{t("header.nav.about", "Om oss")}
								<ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
							</button>
						</DropdownMenuTrigger>

						<DropdownMenuContent align="center" className="min-w-[12rem]">
							{ABOUT_NAV_ITEMS.map((item) => (
								<DropdownMenuItem
									key={item.href}
									onClick={() => onNavigate(item.href)}
								>
									{t(item.label)}
								</DropdownMenuItem>
							))}
						</DropdownMenuContent>
					</DropdownMenu>
					<button
						onClick={() => onNavigate(ROUTES.contact)}
						className={`text-sm font-semibold transition px-2 py-1 rounded-md ${
							location.pathname === ROUTES.contact
								? "text-sky-600"
								: "text-foreground/70 hover:text-foreground"
						}`}
						aria-current={
							location.pathname === ROUTES.contact ? "page" : undefined
						}
					>
						{t("header.nav.contact")}
					</button>
				</nav>

				<div className="flex items-center gap-1">
					<Button
						variant="ghost"
						size="icon"
						className="relative"
						onClick={onCartClick}
						aria-label={t("header.cart")}
					>
						<ShoppingCart className="h-5 w-5" />
						{cartItemCount > 0 && (
							<span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground">
								{cartItemCount}
							</span>
						)}
					</Button>

					<LanguageToggle />

					<Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
						<SheetTrigger asChild>
							<Button
								variant="ghost"
								size="icon"
								className="md:hidden"
								aria-label={t("header.menu")}
							>
								<Menu className="h-5 w-5" />
							</Button>
						</SheetTrigger>

						<SheetContent side="right" className="w-64">
							<nav className="mt-8 flex flex-col gap-6">
								<button
									onClick={() => {
										scrollTo("home");
										setMobileOpen(false);
									}}
									className={`text-lg font-semibold px-2 py-1 rounded-md text-left ${homeActive ? "text-sky-600" : "text-foreground"}`}
								>
									{t("header.nav.home", "Hjem")}
								</button>
								<button
									onClick={() => {
										scrollTo("baby-produkter");
										setMobileOpen(false);
									}}
									className={`text-lg font-semibold px-2 py-1 rounded-md text-left ${productsActive ? "text-sky-600" : "text-foreground"}`}
								>
									{t("header.nav.products")}
								</button>

								<div className="flex flex-col gap-2">
									<span
										className={`text-lg font-semibold px-2 py-1 ${aboutActive ? "text-sky-600" : "text-foreground"}`}
									>
										{t("header.nav.about", "Om oss")}
									</span>

									{ABOUT_NAV_ITEMS.map((item) => (
										<button
											key={item.href}
											onClick={() => {
												onNavigate(item.href);
												setMobileOpen(false);
											}}
											className="pl-6 text-base text-foreground/80 text-left"
										>
											{t(item.label)}
										</button>
									))}
								</div>
								<button
									onClick={() => {
										onNavigate(ROUTES.contact);
										setMobileOpen(false);
									}}
									className={`text-lg font-semibold text-left ${location.pathname === ROUTES.contact ? "text-sky-600" : "text-foreground"}`}
								>
									{t("header.nav.contact")}
								</button>
							</nav>
						</SheetContent>
					</Sheet>
				</div>
			</div>
		</header>
	);
};

export default Header;
