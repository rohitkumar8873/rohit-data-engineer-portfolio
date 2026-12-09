"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, CheckCircle2, CircleDot, Download, EyeOff, GitFork, Loader2, RefreshCw, RotateCcw, Sparkles, Star } from "lucide-react";
import { discoverRepos, importRepos, setRepoIgnored, type DiscoveredRepo, type RepoStatus } from "@/app/admin/actions/github";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "./toast";
import { RepoRefreshPanel } from "./repo-refresh";
import { formatDate, timeAgo, cn } from "@/lib/utils";

const STATUS: Record<RepoStatus, { label: string; variant: "success" | "cyan" | "warning" | "secondary" }> = {
  new: { label: "New", variant: "cyan" },
  updated: { label: "Updated on GitHub", variant: "warning" },
  imported: { label: "In portfolio", variant: "success" },
  ignored: { label: "Hidden", variant: "secondary" },
};

export function GithubSync() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [repos, setRepos] = useState<DiscoveredRepo[] | null>(null);
  const [meta, setMeta] = useState<{ username: string; syncedAt: string } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<RepoStatus | "all">("all");
  const [showForks, setShowForks] = useState(false);

  const sync = () =>
    start(async () => {
      const res = await discoverRepos();
      if (!res.ok) return toast("error", res.error);
      setRepos(res.data!.repos);
      setMeta({ username: res.data!.username, syncedAt: res.data!.syncedAt });
      setSelected(new Set());
      const n = res.data!.repos.filter((r) => r.status === "new").length;
      const u = res.data!.repos.filter((r) => r.status === "updated").length;
      toast("success", `Found ${res.data!.repos.length} repositories: ${n} new, ${u} updated.`);
    });

  const doImport = (names: string[]) =>
    start(async () => {
      const res = await importRepos(names);
      if (!res.ok) return toast("error", res.error);
      toast("success", res.message ?? "Imported");
      res.data?.failed.forEach((f) => toast("error", `${f.name}: ${f.error}`));
      router.refresh();
      const again = await discoverRepos();
      if (again.ok) setRepos(again.data!.repos);
      setSelected(new Set());
    });

  const ignore = (r: DiscoveredRepo, v: boolean) =>
    start(async () => {
      const res = await setRepoIgnored(r.id, r.full_name, v);
      if (!res.ok) return toast("error", res.error);
      setRepos((list) => list?.map((x) => (x.id === r.id ? { ...x, status: v ? "ignored" : "new" } : x)) ?? null);
    });

  const visible = (repos ?? []).filter((r) => (filter === "all" ? r.status !== "ignored" || false : r.status === filter)).filter((r) => showForks || !r.fork);
  const counts = (repos ?? []).reduce<Record<string, number>>((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {});

  return (
    <div className="space-y-6">
      <div className="glass flex flex-wrap items-center gap-3 rounded-2xl p-5">
        <div className="mr-auto">
          <p className="font-medium">GitHub account: {meta?.username ?? "from Settings"}</p>
          <p className="text-xs text-muted-foreground">
            {meta ? `Last synced ${timeAgo(meta.syncedAt)}.` : "Click Sync to compare your public repositories with the portfolio."} Uses the free GitHub REST API (60 requests/hour without a token).
          </p>
        </div>
        <Button onClick={sync} disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <RefreshCw />} Sync GitHub repositories
        </Button>
        <Button variant="outline" disabled={pending || selected.size === 0} onClick={() => doImport([...selected])}>
          <Download /> Import selected ({selected.size})
        </Button>
      </div>

      {repos && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {(["all", "new", "updated", "imported", "ignored"] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={cn("rounded-full border px-3 py-1 text-xs", filter === f ? "border-violet-500 bg-violet-500/15" : "border-border text-muted-foreground")}>
                {f === "all" ? `All (${repos.length - (counts.ignored ?? 0)})` : `${STATUS[f].label} (${counts[f] ?? 0})`}
              </button>
            ))}
            <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={showForks} onChange={(e) => setShowForks(e.target.checked)} className="accent-violet-600" /> Show forks
            </label>
          </div>
          <ul className="space-y-3">
            {visible.map((r) => (
              <li key={r.id} className={cn("glass rounded-2xl p-5", selected.has(r.full_name) && "ring-2 ring-violet-500")}>
                <div className="flex flex-wrap items-start gap-4">
                  {r.status === "new" && (
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.name}`}
                      className="mt-1 h-4 w-4 accent-violet-600"
                      checked={selected.has(r.full_name)}
                      onChange={(e) => {
                        const s = new Set(selected);
                        if (e.target.checked) s.add(r.full_name);
                        else s.delete(r.full_name);
                        setSelected(s);
                      }}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <a href={r.html_url} target="_blank" rel="noreferrer" className="font-mono font-medium hover:text-violet-500">{r.name}</a>
                      <Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge>
                      {r.fork && <Badge variant="outline">fork</Badge>}
                      {r.archived && <Badge variant="outline"><Archive className="h-3 w-3" /> archived</Badge>}
                      {r.project && !r.project.is_published && <Badge variant="secondary">awaiting your approval</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{r.description ?? <em>No description on GitHub</em>}</p>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                      {r.language && <span className="flex items-center gap-1"><CircleDot className="h-3 w-3" /> {r.language}</span>}
                      <span className="flex items-center gap-1"><Star className="h-3 w-3" /> {r.stars}</span>
                      <span className="flex items-center gap-1"><GitFork className="h-3 w-3" /> {r.forks}</span>
                      <span>branch: {r.default_branch}</span>
                      <span>pushed {formatDate(r.pushed_at)}</span>
                      {r.topics.map((t) => <span key={t} className="font-mono">#{t}</span>)}
                    </div>
                    {r.status === "updated" && r.changes?.length ? <p className="mt-2 text-xs text-amber-500">Changed on GitHub: {r.changes.join(", ")}</p> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {r.status === "new" && (
                      <>
                        <Button size="sm" disabled={pending} onClick={() => doImport([r.full_name])}><Sparkles /> Import</Button>
                        <Button size="sm" variant="ghost" disabled={pending} onClick={() => ignore(r, true)} title="Hide from this list"><EyeOff /></Button>
                      </>
                    )}
                    {r.status === "ignored" && (
                      <Button size="sm" variant="ghost" disabled={pending} onClick={() => ignore(r, false)}><RotateCcw /> Unhide</Button>
                    )}
                    {r.project && (
                      <Link href={`/admin/projects/${r.project.id}`} className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-3 text-xs hover:bg-accent">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Edit / publish
                      </Link>
                    )}
                  </div>
                </div>
                {r.project && r.status === "updated" && (
                  <div className="mt-4 border-t border-border pt-4">
                    <RepoRefreshPanel projectId={r.project.id} lastSynced={null} fullName={r.full_name} compact />
                  </div>
                )}
              </li>
            ))}
          </ul>
          {visible.length === 0 && <p className="text-sm text-muted-foreground">No repositories in this view.</p>}
        </>
      )}
    </div>
  );
}
