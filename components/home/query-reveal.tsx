"use client";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Reveals a section like a query result: an empty table with the query on it,
 * then a scan line passes and leaves the content behind.
 * Content is only hidden once JavaScript runs and only if it is still off screen.
 */
export function QueryReveal({ query, children }: { query: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset.scan = "wait";
    let timer = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        el.dataset.scan = "run";
        timer = window.setTimeout(() => delete el.dataset.scan, 1900);
      },
      { rootMargin: "0px 0px -18% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(timer);
      delete el.dataset.scan;
    };
  }, []);
  return (
    <div ref={ref} className="query-reveal">
      <div className="query-reveal-body">{children}</div>
      <div aria-hidden className="query-reveal-table">
        <code>{query}</code>
      </div>
      <span aria-hidden className="query-reveal-line" />
    </div>
  );
}
