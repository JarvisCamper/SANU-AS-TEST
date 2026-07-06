import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useSection } from "@/contexts/SectionContext";
import { ROUTES } from "@/lib/urls";
import { indexPaths } from "@/lib/constants";

export const useHeaderState = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const location = useLocation();
  const { activeSection } = useSection();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 80);
    };

    handleScroll();

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const onIndex = indexPaths.includes(location.pathname);

  const productSections = new Set([
    "baby-produkter",
    "hunde-produkter",
  ]);

  const aboutSections = new Set([
    "historien",
    "kvalitet",
  ]);

  const inProductSection = productSections.has(activeSection ?? "");
  const inAboutSection = aboutSections.has(activeSection ?? "");

  // When on any index path, the active section drives highlighting.
  // Home is active by default unless we're clearly inside another section.
  const homeActive = onIndex && !inProductSection && !inAboutSection;

  const productsActive =
    location.pathname === ROUTES.products ||
    (onIndex && inProductSection);

  const aboutActive =
    location.pathname.startsWith("/om-oss") ||
    (onIndex && inAboutSection);

  return {
    mobileOpen,
    setMobileOpen,
    scrolled,
    homeActive,
    productsActive,
    aboutActive,
    location,
  };
};