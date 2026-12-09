"use client";
import { useState } from "react";
import { Check, Copy, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CodeTab {
  label: string;
  title?: string;
  code: string;
  html: string;
}

export function CodeTabs({ tabs }: { tabs: CodeTab[] }) {
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const tab = tabs[active] ?? tabs[0];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(tab.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="not-prose my-6 overflow-hidden rounded-xl border border-border bg-[#0b1020] text-[#e6e9f2] shadow-lg shadow-black/10">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-2">
        <div className="flex items-center overflow-x-auto" role="tablist">
          {tabs.length === 1 ? (
            <span className="flex items-center gap-2 px-2 py-2 font-mono text-xs text-slate-400">
              <Terminal className="h-3.5 w-3.5" /> {tab.title ?? tab.label}
            </span>
          ) : (
            tabs.map((t, i) => (
              <button
                key={i}
                role="tab"
                aria-selected={i === active}
                onClick={() => setActive(i)}
                className={cn(
                  "relative px-3 py-2 font-mono text-xs transition-colors",
                  i === active ? "text-white" : "text-slate-400 hover:text-slate-200",
                )}
              >
                {t.title ?? t.label}
                {i === active && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-gradient-to-r from-violet-500 to-cyan-400" />}
              </button>
            ))
          )}
        </div>
        <button onClick={copy} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Copy code">
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-[13px] leading-6">
        <code className="hljs" dangerouslySetInnerHTML={{ __html: tab.html }} />
      </pre>
    </div>
  );
}
