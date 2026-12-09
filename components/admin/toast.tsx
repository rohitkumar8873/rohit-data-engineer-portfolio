"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";

type Toast = { id: number; kind: "success" | "error"; text: string };
const listeners = new Set<(t: Toast) => void>();
let n = 0;

export function toast(kind: Toast["kind"], text: string) {
  const t = { id: ++n, kind, text };
  listeners.forEach((l) => l(t));
}

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => {
    const l = (t: Toast) => {
      setItems((s) => [...s, t]);
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== t.id)), 4500);
    };
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="glass pointer-events-auto flex items-start gap-3 rounded-xl p-4 text-sm shadow-xl" role={t.kind === "error" ? "alert" : "status"}>
          {t.kind === "success" ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" /> : <XCircle className="h-5 w-5 shrink-0 text-red-500" />}
          <p>{t.text}</p>
        </div>
      ))}
    </div>
  );
}
