"use client";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";

/** Career list whose line fills as you scroll, with a data packet at its tip. Each stop lights up when reached. */
export function TimelineFlow({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 60%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28 });
  const top = useTransform(progress, (v) => `${Math.min(1, Math.max(0, v)) * 100}%`);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return progress.on("change", (v) => {
      const reached = v * el.offsetHeight;
      for (const stop of el.querySelectorAll<HTMLElement>(":scope > li[data-stop]")) stop.dataset.on = String(stop.offsetTop <= reached);
    });
  }, [progress]);

  return (
    <ol ref={ref} className="relative space-y-8 border-l border-border pl-8" data-testid="experience-timeline">
      <li aria-hidden role="presentation" className="pointer-events-none absolute inset-y-0 motion-reduce:hidden -left-px !m-0 w-px">
        <motion.span className="absolute inset-0 origin-top bg-gradient-to-b from-violet-500 to-cyan-400" style={{ scaleY: progress }} />
        <motion.span className="absolute left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400 shadow-[0_0_12px_3px_rgba(34,211,238,0.6)]" style={{ top }} />
      </li>
      {children}
    </ol>
  );
}
