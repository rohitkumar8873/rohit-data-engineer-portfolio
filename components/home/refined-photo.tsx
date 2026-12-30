"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Number of blocks across the photo at each refinement step, timed with the wordmark stages. */
const STEPS = [
  { at: 0, blocks: 5 },
  { at: 750, blocks: 9 },
  { at: 1750, blocks: 18 },
  { at: 2750, blocks: 40 },
];
const DONE = 3500;

/** Profile photo that starts as coarse blocks and sharpens as the data gets cleaner. */
export function RefinedPhoto({ src, name, className }: { src: string; name: string; className?: string }) {
  const img = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const timers = useRef<number[]>([]);
  const started = useRef(false);

  const start = useCallback(() => {
    const i = img.current, c = canvas.current;
    const ctx = c?.getContext("2d");
    if (started.current || !i?.naturalWidth || !c || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // On a slow connection the CSS has already shown the photo; leave it alone.
    if (Number(i.getAnimations()[0]?.currentTime ?? 2500) >= 2500) return;
    started.current = true;
    const side = Math.min(i.naturalWidth, i.naturalHeight);
    const sx = (i.naturalWidth - side) / 2, sy = (i.naturalHeight - side) / 2;
    c.style.transition = "none";
    c.style.opacity = "1";
    for (const s of STEPS)
      timers.current.push(window.setTimeout(() => {
        // Drawn tiny, then scaled up by CSS with image-rendering: pixelated.
        c.width = c.height = s.blocks;
        ctx.drawImage(i, sx, sy, side, side, 0, 0, s.blocks, s.blocks);
      }, s.at));
    timers.current.push(window.setTimeout(() => {
      c.style.transition = "opacity .5s ease";
      c.style.opacity = "0";
    }, DONE));
  }, []);

  useEffect(() => {
    if (img.current?.complete) start(); // already loaded before hydration
    const pending = timers;
    return () => {
      pending.current.forEach(clearTimeout);
      pending.current = [];
      started.current = false;
    };
  }, [start]);

  return (
    <div className={cn("glow relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl sm:h-40 sm:w-40 lg:h-48 lg:w-48", className)}>
      <Image ref={img} src={src} alt={name} width={384} height={384} loading="eager" onLoad={start} className="photo-wait h-full w-full object-cover" />
      <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full opacity-0 [image-rendering:pixelated]" />
    </div>
  );
}
