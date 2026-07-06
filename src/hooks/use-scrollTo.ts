import { useNavigate, useLocation } from "react-router-dom";
import { SECTION_TO_PATH } from "@/lib/urls";

interface UseScrollNavigationProps {
  setMobileOpen?: (open: boolean) => void;
}

export const useScrollNavigation = ({
  setMobileOpen,
}: UseScrollNavigationProps = {}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const getScrollOffset = (targetId: string) => {
    if (targetId === "baby-produkter" || targetId === "hunde-produkter") return 140;
    return 80;
  };

  const scrollTo = (id: string) => {
    setMobileOpen?.(false);

    const targetRoute = SECTION_TO_PATH[id] ?? "/";

    // already on correct route
    if (location.pathname === targetRoute) {
      const el = document.getElementById(id);

      if (!el) return;

      const top =
        el.getBoundingClientRect().top +
        window.scrollY -
        getScrollOffset(id);

      window.scrollTo({
        top,
        behavior: "smooth",
      });

      return;
    }

    // navigate to proper route
    navigate(targetRoute, {
      state: {
        scrollTo: id,
      },
    });
  };

  return {
    scrollTo,
  };
};