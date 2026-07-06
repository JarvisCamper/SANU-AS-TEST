import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Scrolls to the top whenever the pathname changes.
 * Skips when navigating with a `background` location (modal routes).
 */
const ScrollToTop = () => {
  const { pathname, state } = useLocation();

  useEffect(() => {
    const hasBackground = state && (state as { background?: unknown }).background;
    if (hasBackground) return;
    const preserveScroll = state && (state as { preserveScroll?: boolean }).preserveScroll;
    if (preserveScroll) return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname, state]);

  return null;
};

export default ScrollToTop;
