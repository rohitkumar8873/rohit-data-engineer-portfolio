"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Lays out children that arrive one after another, like rows landing in a table.
 * Children already on screen animate with CSS alone, so nothing depends on JavaScript.
 * Children further down wait until they are scrolled into view.
 */
export function Batch({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const waiting = ([...el.children] as HTMLElement[]).filter((c) => c.getBoundingClientRect().top > window.innerHeight);
    const io = new IntersectionObserver(
      (entries) => {
        entries.filter((e) => e.isIntersecting).forEach((e, i) => {
          const item = e.target as HTMLElement;
          item.style.setProperty("--row-delay", `${Math.min(i, 8) * 90}ms`);
          delete item.dataset.wait;
          io.unobserve(item);
        });
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    for (const c of waiting) {
      c.dataset.wait = "";
      io.observe(c);
    }
    return () => {
      io.disconnect();
      waiting.forEach((c) => delete c.dataset.wait);
    };
  }, []);
  return <div ref={ref} className={cn("batch", className)}>{children}</div>;
}
