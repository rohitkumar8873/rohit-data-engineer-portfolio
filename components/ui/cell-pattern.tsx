import { cn } from "@/lib/utils";

/** Flat colour sets: ground, resting cell, lit cell. */
const TONES = [
  ["#6847f5", "#7f66ff", "#e4ddff"],
  ["#bfe9f7", "#9bd8ec", "#14151d"],
  ["#1d1f2b", "#2c2f40", "#7f66ff"],
  ["#f4bd3a", "#e3a51c", "#14151d"],
] as const;

/** Same text, same picture: a small seeded random number generator. */
function seeded(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Decorative cover made of data cells, unique to each `seed`. Some cells are missing, a few are lit. */
export function CellPattern({ seed, cols = 18, rows = 6, className }: { seed: string; cols?: number; rows?: number; className?: string }) {
  const random = seeded(seed);
  const [ground, rest, lit] = TONES[Math.floor(random() * TONES.length)];
  const heights = Array.from({ length: cols }, () => random());
  const cells = [];
  for (let x = 0; x < cols; x++)
    for (let y = 0; y < rows; y++) {
      const roll = random();
      const filled = 1 - y / rows < 0.25 + heights[x] * 0.75;
      if (!filled || roll < 0.12) continue;
      cells.push(<rect key={`${x}-${y}`} x={x * 10 + 1} y={y * 10 + 1} width={8} height={8} fill={roll > 0.84 ? lit : rest} />);
    }
  return (
    <svg aria-hidden viewBox={`0 0 ${cols * 10} ${rows * 10}`} preserveAspectRatio="xMidYMax slice" className={cn("block", className)} style={{ background: ground }}>
      {cells}
    </svg>
  );
}
