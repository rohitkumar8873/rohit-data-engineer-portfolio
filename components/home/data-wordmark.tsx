"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { RotateCcw } from "lucide-react";

/**
 * Hero intro: the name is "produced" by a small medallion pipeline.
 *   raw    -> loose tokens drift in
 *   bronze -> they land as-is, in uneven batches
 *   silver -> they snap into a clean table and duplicates drop out
 *   gold   -> the rows assemble into the name
 * The name itself is real text underneath, so it works without JavaScript,
 * for screen readers and with reduced motion (which skips the animation).
 */

const STAGES = [
  { key: "raw", at: 0, note: "events arriving" },
  { key: "bronze", at: 0.75, note: "landed as-is" },
  { key: "silver", at: 1.75, note: "duplicates removed" },
  { key: "gold", at: 2.75, note: "ready to query" },
] as const;
const END = 4.3;
/** After this long the CSS has already shown the name, so the intro is skipped. Matches the delay in globals.css. */
const LATEST_START = 2500;
const TOKENS = ["0", "1", "{", "}", "null", ",", "id", "[ ]", "ts", ";"];

type Cell = {
  rawX: number; rawY: number;
  bronzeX: number; bronzeY: number;
  silverX: number; silverY: number;
  goldX: number; goldY: number;
  delay: number; token: string | null; duplicate: boolean; hue: number;
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const rgb = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(mix(v, b[i], t)));
const SLATE = [125, 140, 165], BRONZE = [205, 122, 62], SILVER = [176, 190, 212], GOLD = [250, 196, 60];

/** Reads the letter shapes of the rendered words and returns the cells that fill them. */
function buildCells(stage: HTMLElement, words: HTMLElement[], width: number, height: number) {
  const origin = stage.getBoundingClientRect();
  const probe = document.createElement("canvas");
  probe.width = width;
  probe.height = height;
  const ctx = probe.getContext("2d", { willReadFrequently: true });
  if (!ctx || !words.length) return null;
  const style = getComputedStyle(words[0]);
  const fontSize = parseFloat(style.fontSize);
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx.textBaseline = "alphabetic";
  for (const word of words) {
    const box = word.getBoundingClientRect();
    const text = word.textContent ?? "";
    const m = ctx.measureText(text);
    const baseline = box.top - origin.top + (box.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
    ctx.fillText(text, box.left - origin.left, baseline);
  }
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const step = Math.max(3, Math.round(fontSize / 24));
  const targets: { x: number; y: number }[] = [];
  for (let y = step / 2; y < height; y += step)
    for (let x = step / 2; x < width; x += step)
      if (pixels[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] > 120) targets.push({ x, y });
  if (!targets.length) return null;

  // Silver: one even table across the stage, filled column by column so cells travel short distances.
  const total = targets.length;
  const gap = Math.sqrt((width * height) / total);
  const rows = Math.max(1, Math.floor(height / gap));
  const cols = Math.ceil(total / rows);
  const order = targets.map((t, i) => ({ ...t, i })).sort((a, b) => a.x - b.x || a.y - b.y);
  const cells: Cell[] = order.map((t, i) => {
    const col = Math.floor(i / rows), row = i % rows;
    const silverX = ((col + 0.5) / cols) * width;
    const silverY = ((row + 0.5) / rows) * height;
    const batch = Math.floor((silverX / width) * 9);
    return {
      rawX: Math.random() * width * 1.2 - width * 0.1,
      rawY: Math.random() < 0.5 ? -Math.random() * height * 0.5 : height * (1 + Math.random() * 0.5),
      bronzeX: ((batch + 0.5) / 9) * width + (Math.random() - 0.5) * (width / 9) * 0.82,
      bronzeY: height - Math.pow(Math.random(), 1.4) * height * (0.55 + 0.4 * Math.abs(Math.sin(batch * 2.3))),
      silverX, silverY, goldX: t.x, goldY: t.y,
      delay: Math.random(), token: Math.random() < 0.13 ? TOKENS[Math.floor(Math.random() * TOKENS.length)] : null,
      duplicate: false, hue: t.x / width,
    };
  });
  const extras = cells.filter(() => Math.random() < 0.1).map((c) => ({ ...c, duplicate: true, bronzeX: c.bronzeX + step * 2, delay: Math.random() }));
  return { cells: [...cells, ...extras], step };
}

/** On a slow connection the CSS fallback shows the name before JavaScript is ready. */
function nameAlreadyShown(stage: HTMLElement | null) {
  const text = stage?.querySelector(".wordmark-text");
  return !text || Number(text.getAnimations()[0]?.currentTime ?? LATEST_START) >= LATEST_START;
}

export function DataWordmark({ name, photo }: { name: string; photo?: React.ReactNode }) {
  const words = name.trim().split(/\s+/);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frame = useRef(0);
  const [stage, setStage] = useState(STAGES.length - 1);
  const [phase, setPhase] = useState<"waiting" | "playing" | "done">("waiting");
  const playing = phase === "playing";

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    const c = canvasRef.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setPhase("done");
    setStage(STAGES.length - 1);
  }, []);

  const play = useCallback(() => {
    const host = stageRef.current, canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!host || !canvas || !ctx) return;
    cancelAnimationFrame(frame.current);
    const width = Math.round(host.clientWidth), height = Math.round(host.clientHeight);
    const built = buildCells(host, [...host.querySelectorAll<HTMLElement>("[data-word]")], width, height);
    if (!built) return;
    const { cells, step } = built;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const mono = getComputedStyle(document.body).getPropertyValue("--font-geist-mono") || "monospace";
    const ink = (getComputedStyle(host).color.match(/[\d.]+/g) ?? ["127", "102", "255"]).slice(0, 3).map(Number);
    let start = 0, shown = -1;
    setPhase("playing");

    const draw = (now: number) => {
      start ||= now;
      const t = (now - start) / 1000;
      if (t >= END) return stop();
      const current = STAGES.findLastIndex((s) => t >= s.at);
      if (current !== shown) setStage((shown = current));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.font = `${Math.max(9, step * 2.2)}px ${mono}`;
      const fadeOut = 1 - ease((t - 3.85) / 0.4);
      for (const c of cells) {
        const land = ease((t - c.delay * 0.55) / 0.8);
        const clean = ease((t - 1.7 - c.delay * 0.25) / 0.6);
        const serve = ease((t - 2.7 - c.hue * 0.45 - c.delay * 0.1) / 0.55);
        let x = mix(mix(c.rawX, c.bronzeX, land), c.silverX, clean);
        let y = mix(mix(c.rawY, c.bronzeY, land), c.silverY, clean);
        let alpha = clamp(t * 2.5) * fadeOut;
        let color = rgb(rgb(SLATE, BRONZE, land), SILVER, clean);
        if (c.duplicate) {
          const drop = clamp((t - 1.75 - c.delay * 0.35) / 0.6);
          x = mix(c.rawX, c.bronzeX, land);
          y = mix(c.rawY, c.bronzeY, land) + drop * drop * height * 0.7;
          alpha *= 1 - drop;
          color = rgb(color, [244, 80, 110], clamp(drop * 4));
        } else {
          x = mix(x, c.goldX, serve);
          y = mix(y, c.goldY, serve);
          const polish = ease((t - 3.2 - c.hue * 0.4) / 0.3);
          color = rgb(rgb(color, GOLD, serve), ink, polish);
        }
        if (alpha <= 0.01) continue;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = `rgb(${color[0]},${color[1]},${color[2]})`;
        if (c.token && clean < 0.5) ctx.fillText(c.token, x, y);
        else {
          const size = mix(step * 0.62, step * 0.86, serve);
          ctx.fillRect(x - size / 2, y - size / 2, size, size);
        }
      }
      ctx.globalAlpha = 1;
      frame.current = requestAnimationFrame(draw);
    };
    frame.current = requestAnimationFrame(draw);
  }, [stop]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    // Letter shapes are sampled from the real font, so wait for it.
    document.fonts.ready.then(() => { if (!cancelled && !nameAlreadyShown(stageRef.current)) play(); });
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width) return; // mobile URL bar only changes the height
      width = window.innerWidth;
      stop();
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame.current);
      window.removeEventListener("resize", onResize);
    };
  }, [play, stop]);

  const vars = { "--chars": name.length, "--word": Math.max(...words.map((w) => w.length)) } as CSSProperties;
  return (
    <div className="wordmark" style={vars}>
      <div className="flex items-center gap-5 sm:gap-8">
        {photo}
        <div className="wordmark-box min-w-0 flex-1">
          <div ref={stageRef} className="relative py-3">
            <span aria-hidden className="wordmark-text" data-phase={phase}>
              {words.map((w, i) => (
                <span key={i}>
                  <span data-word className="inline-block">{w}</span>
                  {i < words.length - 1 ? " " : null}
                </span>
              ))}
            </span>
            <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-xs text-muted-foreground">
        <span aria-hidden className="flex items-center gap-1.5">
          {STAGES.map((s, i) => (
            <span key={s.key} className="flex items-center gap-1.5">
              {i > 0 && <span className="h-px w-3 bg-border sm:w-6" />}
              <span data-stage={s.key} data-on={i <= stage} className="wordmark-stage">{s.key}</span>
            </span>
          ))}
        </span>
        <span aria-hidden className="hidden sm:inline">{STAGES[stage].note}</span>
        <button type="button" onClick={play} aria-label="Replay intro animation" disabled={playing} className="wordmark-replay flex items-center gap-1 hover:text-foreground disabled:opacity-0">
          <RotateCcw className="h-3 w-3" /> replay
        </button>
      </div>
    </div>
  );
}
