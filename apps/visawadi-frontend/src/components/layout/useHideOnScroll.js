"use client";

import { useEffect, useState } from "react";

export default function useHideOnScroll({ threshold = 80, delta = 6 } = {}) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let last = window.scrollY;

    function onScroll() {
      const y = window.scrollY;
      if (reduced.matches || y < 20) {
        setHidden(false);
        last = y;
      } else if (y < last - delta) {
        setHidden(false);
        last = y;
      } else if (y > last + delta) {
        if (y > threshold) setHidden(true);
        last = y;
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold, delta]);

  return hidden;
}
