import { BookMarked, GitFork, Star, Users } from "lucide-react";
import { getGithubStats } from "@/lib/github";
import { ErrorBanner } from "@/components/ui/misc";
import { GithubIcon } from "@/components/layout/icons";
import { formatDate } from "@/lib/utils";

export async function GithubStatsSection({ username }: { username: string }) {
  const stats = await getGithubStats(username);
  if (stats.error) return <ErrorBanner message={`Live GitHub statistics are unavailable: ${stats.error}`} />;
  const total = stats.languages.reduce((s, l) => s + l.count, 0) || 1;
  const latest = [...stats.repos].sort((a, b) => +new Date(b.pushed_at) - +new Date(a.pushed_at)).slice(0, 4);
  const items = [
    { label: "Public repositories", value: stats.user?.public_repos ?? stats.repos.length, icon: BookMarked },
    { label: "Total stars", value: stats.totalStars, icon: Star },
    { label: "Total forks", value: stats.totalForks, icon: GitFork },
    { label: "Followers", value: stats.user?.followers ?? 0, icon: Users },
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="grid grid-cols-2 gap-4 lg:col-span-2">
        {items.map((i) => (
          <div key={i.label} className="glass rounded-2xl p-5">
            <i.icon className="mb-3 h-5 w-5 text-violet-500" />
            <p className="text-3xl font-bold tabular-nums">{i.value}</p>
            <p className="text-sm text-muted-foreground">{i.label}</p>
          </div>
        ))}
        <div className="glass col-span-2 rounded-2xl p-5">
          <p className="mb-3 text-sm font-medium">Languages across repositories</p>
          <div className="flex h-3 overflow-hidden rounded-full bg-muted">
            {stats.languages.map((l, idx) => (
              <span key={l.name} style={{ width: `${(l.count / total) * 100}%`, background: `hsl(${(260 + idx * 47) % 360} 80% 60%)` }} title={`${l.name}: ${l.count}`} />
            ))}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {stats.languages.map((l, idx) => (
              <li key={l.name} className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: `hsl(${(260 + idx * 47) % 360} 80% 60%)` }} />
                {l.name} <span className="tabular-nums">({l.count})</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="glass rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-medium">
          <GithubIcon /> Recently pushed
        </div>
        <ul className="space-y-3">
          {latest.map((r) => (
            <li key={r.id}>
              <a href={r.html_url} target="_blank" rel="noreferrer" className="group block rounded-lg p-2 -m-2 hover:bg-accent">
                <p className="truncate font-mono text-sm group-hover:text-violet-500">{r.name}</p>
                <p className="text-xs text-muted-foreground">
                  {r.language ?? "—"} · {formatDate(r.pushed_at)}
                </p>
              </a>
            </li>
          ))}
        </ul>
        <a href={`https://github.com/${username}`} target="_blank" rel="noreferrer" className="mt-4 inline-block text-xs text-violet-500 hover:underline">
          View GitHub profile →
        </a>
      </div>
    </div>
  );
}
