import { useEffect, useRef } from "react";

export function useScrollDetect(onScroll: () => void, resetKey: number) {
  const hasScrolled = useRef(false);

  useEffect(() => {
    hasScrolled.current = false;
  }, [resetKey]);

  useEffect(() => {
    const handleScroll = () => {
      if (!hasScrolled.current) {
        hasScrolled.current = true;
        onScroll();
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [onScroll]);
}