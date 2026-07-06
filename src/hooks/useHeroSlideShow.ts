import { useState, useEffect, useRef, useCallback } from "react";

const INTERVAL_MS = 4000;

interface UseSlideshowReturn {
  activeIdx: number;
  handleHoverStart: () => void;
}

export function useSlideshow(slideCount: number): UseSlideshowReturn {
  const [activeIdx, setActiveIdx] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startInterval = useCallback(() => {
    if (slideCount < 2) return;
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slideCount);
    }, INTERVAL_MS);
  }, [slideCount]);

  useEffect(() => {
    startInterval();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [startInterval]);

  const handleHoverStart = useCallback(() => {
    if (slideCount < 2) return;
    setActiveIdx((prev) => (prev + 1) % slideCount);
    startInterval();
  }, [slideCount, startInterval]);

  return { activeIdx, handleHoverStart };
}