"use client";
import { useEffect, useMemo, useState } from "react";

export function Typing({ phrases }: { phrases: string[] }) {
  const list = useMemo(() => (phrases.length ? phrases : ["data pipelines"]), [phrases]);
  const [i, setI] = useState(0);
  const [text, setText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const full = list[i % list.length];
    const done = !deleting && text === full;
    const empty = deleting && text === "";
    const delay = done ? 1600 : empty ? 300 : deleting ? 35 : 70;
    const t = setTimeout(() => {
      if (done) setDeleting(true);
      else if (empty) {
        setDeleting(false);
        setI((v) => v + 1);
      } else setText(deleting ? full.slice(0, text.length - 1) : full.slice(0, text.length + 1));
    }, delay);
    return () => clearTimeout(t);
  }, [text, deleting, i, list]);

  return (
    <span className="font-mono text-cyan-600 dark:text-cyan-400" aria-live="polite">
      {text}
      <span className="ml-0.5 inline-block h-[1.1em] w-[2px] translate-y-[3px] animate-pulse bg-current" />
    </span>
  );
}
