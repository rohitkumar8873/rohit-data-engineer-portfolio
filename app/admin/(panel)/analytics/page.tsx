import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { AdminPageTitle } from "@/components/admin/page-title";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Visitors" };

type Summary = {
  today: string;
  views_today: number; views_7d: number; views_30d: number; views_total: number;
  visitors_today: number; visitors_7d: number; visitors_30d: number; visitors_total: number;
  tracking_since: string | null;
  daily: { day: string; views: number; visitors: number }[];
  top_pages: { path: string; views: number }[];
};

const RANGES = [7, 30, 90] as const;

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { days: raw } = await searchParams;
  const days = RANGES.includes(Number(raw) as (typeof RANGES)[number]) ? Number(raw) : 30;
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc("analytics_summary", { p_days: days });
  const s = data as Summary | null;

  if (error || !s) {
    return (
      <>
        <AdminPageTitle title="Visitors" />
        <p className="glass rounded-2xl p-6 text-sm text-red-500">Visitor stats are not available yet. Run the latest SQL migration (20261210000006) in the Supabase SQL Editor.</p>
      </>
    );
  }

  const max = Math.max(1, ...s.daily.map((d) => d.views));
  const W = 720, H = 180, gap = 2;
  const bw = W / s.daily.length - gap;
  const cards = [
    { label: "Visitors today", value: s.visitors_today, sub: `${s.views_today} page views` },
    { label: "Last 7 days", value: s.visitors_7d, sub: `${s.views_7d} page views` },
    { label: "Last 30 days", value: s.visitors_30d, sub: `${s.views_30d} page views` },
    { label: "All time", value: s.visitors_total, sub: `${s.views_total} page views` },
  ];

  return (
    <>
      <AdminPageTitle
        title="Visitors"
        description={`Unique visitors and page views, updated live. ${s.tracking_since ? `Counting since ${formatDate(s.tracking_since)}.` : "Counting starts with the next visit."} Days follow India time.`}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="visitor-cards">
        {cards.map((c) => (
          <div key={c.label} className="glass rounded-2xl p-5">
            <p className="text-sm text-muted-foreground">{c.label}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{c.value.toLocaleString("en-IN")}</p>
            <p className="text-xs text-muted-foreground">{c.sub}</p>
          </div>
        ))}
      </div>

      <section className="glass mb-6 rounded-2xl p-6">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="mr-auto font-semibold">Daily page views</h2>
          {RANGES.map((r) => (
            <Link key={r} href={`/admin/analytics?days=${r}`} className={`rounded-full border px-3 py-1 text-xs ${r === days ? "border-violet-500 text-violet-500" : "border-border text-muted-foreground"}`}>{r} days</Link>
          ))}
        </div>
        <svg viewBox={`0 0 ${W} ${H + 20}`} className="w-full" role="img" aria-label={`Daily page views for the last ${days} days`}>
          <line x1="0" x2={W} y1={H} y2={H} className="stroke-border" />
          {s.daily.map((d, i) => {
            const h = (d.views / max) * (H - 10);
            return (
              <g key={d.day}>
                <rect x={i * (bw + gap)} y={H - h} width={bw} height={h} rx="2" className="fill-violet-500/80">
                  <title>{`${formatDate(d.day)}: ${d.views} views, ${d.visitors} visitors`}</title>
                </rect>
              </g>
            );
          })}
          <text x="0" y={H + 15} className="fill-muted-foreground text-[10px]">{formatDate(s.daily[0]?.day)}</text>
          <text x={W} y={H + 15} textAnchor="end" className="fill-muted-foreground text-[10px]">Today</text>
          <text x="2" y="10" className="fill-muted-foreground text-[10px]">{max} views</text>
        </svg>
      </section>

      <section className="glass rounded-2xl p-6">
        <h2 className="mb-4 font-semibold">Top pages · last {days} days</h2>
        {s.top_pages.length === 0 ? (
          <p className="text-sm text-muted-foreground">No visits recorded yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-muted-foreground"><th className="pb-2 font-normal">Page</th><th className="pb-2 text-right font-normal">Views</th></tr></thead>
            <tbody>
              {s.top_pages.map((p) => (
                <tr key={p.path} className="border-t border-border">
                  <td className="py-2"><Link href={p.path} target="_blank" className="hover:underline">{p.path}</Link></td>
                  <td className="py-2 text-right tabular-nums">{p.views.toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-4 text-xs text-muted-foreground">Privacy: no cookies and no IP addresses are stored. Each browser gets a random id, and bots and Do Not Track browsers are not counted. Browsers where you have logged in to this admin panel are not counted.</p>
      </section>
    </>
  );
}
