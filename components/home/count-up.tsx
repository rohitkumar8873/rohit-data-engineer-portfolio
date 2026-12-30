"use client";
import { animate, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";

/** Counts from 0 to `value` the first time it is seen. The server renders the final number. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || !seen || reduced) return;
    const run = animate(0, value, { duration: 1.2, ease: "easeOut", onUpdate: (v) => { el.textContent = String(Math.round(v)); } });
    return () => {
      run.stop();
      el.textContent = String(value);
    };
  }, [seen, reduced, value]);
  return <span ref={ref}>{value}</span>;
}
