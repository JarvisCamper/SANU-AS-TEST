import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SECTION_TO_PATH } from "@/lib/urls";
import { indexPaths } from "@/lib/constants";

type SectionContextValue = {
  activeSection: string | null;
  setActiveSection: (id: string | null) => void;
};

const SectionContext = createContext<SectionContextValue>({
  activeSection: null,
  setActiveSection: () => {},
});

export const useSection = () => useContext(SectionContext);

export const SectionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const DEV = typeof import.meta !== "undefined" && (import.meta as any).env && (import.meta as any).env.DEV;

  const navigate = useNavigate();
  const location = useLocation();

  // Sections we care about observing. Keep this in sync with page ids.
  const observedIds = ["home", "home-mobile", "baby-produkter", "hunde-produkter", "historien"];

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (DEV) console.debug("[SectionProvider] mount - setting up observers", observedIds);

    let mounted = true;


    const handleSetActive = (id: string | null) => {
      if (!mounted) return;
      setActiveSection((prev) => {
        if (prev === id) return prev;
        return id;
      });
    };

    const threshold = [0.25, 0.5, 0.75];
    const rootMargin = "-25% 0px -40% 0px";

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (DEV) {
          const mapped = entries.map((e) => ({ id: (e.target as HTMLElement).id, ratio: e.intersectionRatio, isIntersecting: e.isIntersecting }));
          console.debug("[SectionProvider] intersection callback", mapped);
        }

        // Choose the most visible intersecting entry
        const intersecting = entries.filter((e) => e.isIntersecting);
        if (intersecting.length > 0) {
          intersecting.sort((a, b) => b.intersectionRatio - a.intersectionRatio);
          const top = intersecting[0];
          const id = (top.target as HTMLElement).id || null;
          handleSetActive(id);
          return;
        }

        // Fallback: choose nearest to viewport center
        const centerId = findCenterId(observedIds);
        handleSetActive(centerId);
      },
      { threshold, rootMargin }
    );

    const observeAll = () => {
      observerRef.current?.disconnect();
      observedIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
          observerRef.current?.observe(el);
          if (DEV) console.debug("[SectionProvider] observing", id);
        }
      });
    };

    const findCenterId = (ids: string[]) => {
      let winner: { id: string | null; distance: number } = { id: null, distance: Infinity };
      const centerY = window.scrollY + window.innerHeight / 2;
      ids.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const elCenterY = window.scrollY + rect.top + rect.height / 2;
        const dist = Math.abs(elCenterY - centerY);
        if (dist < winner.distance) winner = { id, distance: dist };
      });
      return winner.id;
    };

    // scroll fallback: sample center of viewport on scroll
    const onScrollCenterCheck = () => {
      const id = findCenterId(observedIds);
      if (id && id !== activeSection) handleSetActive(id);
    };

    // Mutation observer to re-run observeAll if DOM changes
    const mutationObs = new MutationObserver(() => {
      if (DEV) console.debug("[SectionProvider] DOM mutated - re-observing");
      observeAll();
    });

    // initial setup
    observeAll();
    // initial center check
    const initialCenter = findCenterId(observedIds);
    if (initialCenter) handleSetActive(initialCenter);

    window.addEventListener("scroll", onScrollCenterCheck, { passive: true });
    mutationObs.observe(document.body, { childList: true, subtree: true });

    return () => {
      mounted = false;
      observerRef.current?.disconnect();
      mutationObs.disconnect();
      window.removeEventListener("scroll", onScrollCenterCheck);
      if (DEV) console.debug("[SectionProvider] unmount");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync URL to active section (for non-home sections)
  useEffect(() => {
    if (!activeSection) return;
    if (!indexPaths.includes(location.pathname)) return;

    const isHomeSection =
      activeSection === "home" || activeSection === "home-mobile";

    // Home is handled by the scroll-position effect below — skip here to
    // avoid flicker when the observer mis-fires "home" mid-page.
    if (isHomeSection) return;

    const targetPath = SECTION_TO_PATH[activeSection];
    if (!targetPath || location.pathname === targetPath) return;

    navigate(targetPath, { replace: true, state: { preserveScroll: true } });
  }, [activeSection, location.pathname, navigate]);

  // Sync URL back to "/" when scrolled near the top of an index page.
  // Runs on scroll so it catches scrollY arriving at 0 even when activeSection
  // hasn't changed.
  useEffect(() => {
    if (typeof window === "undefined") return;

    const TOP_THRESHOLD = 120;

    const handleScroll = () => {
      if (window.scrollY > TOP_THRESHOLD) return;
      if (!indexPaths.includes(location.pathname)) return;
      if (location.pathname === "/") return;
      if (activeSection !== "home" && activeSection !== "home-mobile") return;
      navigate("/", { replace: true, state: { preserveScroll: true } });
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [activeSection, location.pathname, navigate]);

  return <SectionContext.Provider value={{ activeSection, setActiveSection }}>{children}</SectionContext.Provider>;
};

export default SectionContext;
