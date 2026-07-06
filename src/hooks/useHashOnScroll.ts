import { useEffect, useRef } from "react";

/**
 * Updates the URL hash as the user scrolls between sections.
 * Pass an array of section ids you want to observe (order doesn't matter).
 */
export default function useHashOnScroll(ids: string[]) {
  const currentRef = useRef<string | null>(null);

  useEffect(() => {
    if (!ids || ids.length === 0) return;

    const elements = ids
      .map((id) => document.getElementById(id))
      .filter(Boolean) as HTMLElement[];
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (!visible) return;
        const id = visible.target.id;
        if (!id || currentRef.current === id) return;
        currentRef.current = id;

        const newUrl = `${window.location.pathname}${window.location.search}#${id}`;
        try {
          window.history.replaceState({}, "", newUrl);
        } catch (e) {
          window.location.hash = `#${id}`;
        }
      },
      {
        root: null,
        threshold: [0.25, 0.5, 0.75],
        rootMargin: "-25% 0px -40% 0px",
      },
    );

    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [ids]);
}
