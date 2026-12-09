"use client";
import { motion } from "framer-motion";
import { BarChart3, Boxes, Database, DownloadCloud, Gem, Sparkles } from "lucide-react";

const STAGES = [
  { label: "Source Systems", sub: "APIs · DBs · Files · Events", icon: Database, color: "from-slate-500 to-slate-400" },
  { label: "Ingestion", sub: "Auto Loader · Kafka · ADF", icon: DownloadCloud, color: "from-sky-500 to-cyan-400" },
  { label: "Bronze", sub: "Raw, append-only Delta", icon: Boxes, color: "from-amber-700 to-orange-500" },
  { label: "Silver", sub: "Cleaned · Conformed · Deduped", icon: Sparkles, color: "from-slate-400 to-zinc-300" },
  { label: "Gold", sub: "Business aggregates · Star schema", icon: Gem, color: "from-yellow-500 to-amber-300" },
  { label: "Analytics & BI", sub: "Dashboards · ML · Reports", icon: BarChart3, color: "from-violet-600 to-fuchsia-500" },
];

export function Pipeline() {
  return (
    <div className="glass glow relative rounded-3xl p-5 sm:p-6" role="img" aria-label="Medallion data pipeline: Source Systems to Ingestion to Bronze to Silver to Gold to Analytics and BI">
      <div className="mb-4 flex items-center justify-between">
        <span className="font-mono text-xs text-muted-foreground">lakehouse/medallion.pipeline</span>
        <span className="flex items-center gap-1.5 font-mono text-xs text-emerald-500">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> streaming
        </span>
      </div>
      <ol className="relative space-y-0">
        {STAGES.map((s, idx) => (
          <li key={s.label} className="relative">
            <motion.div
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.12, duration: 0.4 }}
              className="flex items-center gap-3 rounded-xl border border-border bg-background/50 px-3 py-2.5"
            >
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br ${s.color} text-white`}>
                <s.icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{s.label}</p>
                <p className="truncate font-mono text-[11px] text-muted-foreground">{s.sub}</p>
              </div>
            </motion.div>
            {idx < STAGES.length - 1 && (
              <div className="relative mx-auto h-6 w-6">
                <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
                  <line x1="12" y1="0" x2="12" y2="24" className="flow-line" stroke="url(#g)" strokeWidth="2" />
                  <defs>
                    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#8b5cf6" />
                      <stop offset="1" stopColor="#22d3ee" />
                    </linearGradient>
                  </defs>
                </svg>
                <motion.span
                  className="absolute left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-cyan-400 shadow-[0_0_8px_2px_rgba(34,211,238,0.7)]"
                  animate={{ top: ["0%", "100%"], opacity: [0, 1, 0] }}
                  transition={{ duration: 1.1, repeat: Infinity, delay: idx * 0.18, ease: "linear" }}
                />
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
