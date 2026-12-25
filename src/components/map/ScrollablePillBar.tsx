"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";

interface ScrollablePillBarProps {
  children: ReactNode;
  className?: string;
  trackClassName?: string;
  role?: string;
  ariaLabel?: string;
}

/**
 * Frosted Lakeglass horizontal pill bar that keeps equal outer gutters on
 * both edges at every viewport width. Putting overflow scrolling on an inner
 * track (inside the bordered outer pill's padding) prevents clipped labels
 * from colliding with the curved outer border and preserves trailing spacing.
 */
export function ScrollablePillBar({
  children,
  className = "",
  trackClassName = "",
  role,
  ariaLabel,
}: ScrollablePillBarProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const updateEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft < maxScroll - 2;
    setEdges((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right }
    );
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const rafId = window.requestAnimationFrame(updateEdges);
    el.addEventListener("scroll", updateEdges, { passive: true });
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => updateEdges())
        : null;
    observer?.observe(el);
    window.addEventListener("resize", updateEdges, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", updateEdges);
      observer?.disconnect();
      window.removeEventListener("resize", updateEdges);
    };
  }, [updateEdges, children]);

  const maskImage =
    edges.left && edges.right
      ? "linear-gradient(to right, transparent 0, #000 14px, #000 calc(100% - 14px), transparent 100%)"
      : edges.right
        ? "linear-gradient(to right, #000 0, #000 calc(100% - 14px), transparent 100%)"
        : edges.left
          ? "linear-gradient(to right, transparent 0, #000 14px, #000 100%)"
          : undefined;

  return (
    <div
      role={role}
      aria-label={ariaLabel}
      className={`pointer-events-auto relative min-w-0 max-w-full overflow-hidden rounded-full border border-[#123C3A]/10 bg-white/85 p-1 shadow-sm backdrop-blur-md ${className}`}
    >
      <div
        ref={trackRef}
        style={
          maskImage ? { WebkitMaskImage: maskImage, maskImage } : undefined
        }
        className={`jr-no-scrollbar flex flex-nowrap items-center overflow-x-auto overscroll-x-contain scroll-px-5 scroll-smooth rounded-full ${trackClassName}`}
      >
        {children}
      </div>
    </div>
  );
}
