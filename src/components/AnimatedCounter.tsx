"use client";

import { useEffect, useState } from "react";

export function AnimatedCounter({
  value,
  durationMs = 520,
}: {
  value: number;
  durationMs?: number;
}) {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (value <= 0) {
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(value * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [value, durationMs]);

  const effectiveValue = value <= 0 ? value : displayValue;
  return <span className="tabular-nums">{effectiveValue}</span>;
}
