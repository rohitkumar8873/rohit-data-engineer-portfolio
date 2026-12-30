import type { CSSProperties } from "react";

/** Heading text whose letters pass through bronze, silver and gold before settling. CSS only. */
export function RefinedTitle({ text }: { text: string }) {
  const words = text.split(" ");
  const step = Math.min(35, 700 / Math.max(1, text.length)); // long titles take no longer than short ones
  const starts = words.map((_, w) => words.slice(0, w).join(" ").length);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((word, w) => (
          <span key={w}>
            <span className="inline-block">
              {[...word].map((letter, i) => (
                <span key={i} className="refined-letter" style={{ "--letter-delay": `${Math.round((starts[w] + i) * step)}ms` } as CSSProperties}>
                  {letter}
                </span>
              ))}
            </span>
            {w < words.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </>
  );
}
