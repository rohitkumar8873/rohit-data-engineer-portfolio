"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RefreshCw } from "lucide-react";
import { applyRepoChanges, refreshRepo, type FieldChange } from "@/app/admin/actions/github";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "./toast";
import { timeAgo } from "@/lib/utils";
import { GithubIcon } from "@/components/layout/icons";

/** "Refresh Repository" + "Update Project Details" with per-field confirmation. */
export function RepoRefreshPanel({ projectId, lastSynced, fullName, compact = false }: { projectId: string; lastSynced: string | null; fullName: string | null; compact?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [changes, setChanges] = useState<FieldChange[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const refresh = () =>
    start(async () => {
      const res = await refreshRepo(projectId);
      if (!res.ok) return toast("error", res.error);
      toast("success", res.message ?? "Refreshed");
      const c = res.data?.changes ?? [];
      setChanges(c);
      setSelected(new Set(c.filter((x) => !x.manuallyEdited).map((x) => x.field)));
      router.refresh();
    });

  const apply = () =>
    start(async () => {
      const res = await applyRepoChanges(projectId, [...selected]);
      if (!res.ok) return toast("error", res.error);
      toast("success", res.message ?? "Updated");
      setChanges(null);
      router.refresh();
      // Reload so the form shows the updated values.
      window.location.reload();
    });

  return (
    <div className={compact ? "" : "glass rounded-2xl p-5"}>
      <div className="flex flex-wrap items-center gap-3">
        {!compact && (
          <div className="mr-auto">
            <p className="flex items-center gap-2 text-sm font-medium"><GithubIcon /> {fullName ?? "GitHub repository"}</p>
            <p className="text-xs text-muted-foreground">Last synced {lastSynced ? timeAgo(lastSynced) : "never"}. Refreshing updates stars, forks, languages and README; your text is only changed for fields you confirm.</p>
          </div>
        )}
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={refresh}>
          {pending ? <Loader2 className="animate-spin" /> : <RefreshCw />} Refresh repository
        </Button>
      </div>
      {changes && changes.length > 0 && (
        <div className="mt-5 space-y-3">
          <p className="text-sm font-medium">Changes available from GitHub — select what to apply:</p>
          {changes.map((c) => (
            <label key={c.field} className="block cursor-pointer rounded-xl border border-border p-4 hover:bg-accent/30">
              <div className="mb-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-violet-600"
                  checked={selected.has(c.field)}
                  onChange={(e) => {
                    const s = new Set(selected);
                    if (e.target.checked) s.add(c.field);
                    else s.delete(c.field);
                    setSelected(s);
                  }}
                />
                <span className="text-sm font-medium">{c.label}</span>
                {c.manuallyEdited && <Badge variant="warning">You edited this — will overwrite your text</Badge>}
              </div>
              <div className="grid gap-3 text-xs md:grid-cols-2">
                <div>
                  <p className="mb-1 text-muted-foreground">Current</p>
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-red-500/5 p-2">{c.current || "(empty)"}</pre>
                </div>
                <div>
                  <p className="mb-1 text-muted-foreground">From GitHub</p>
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-emerald-500/5 p-2">{c.proposed}</pre>
                </div>
              </div>
            </label>
          ))}
          <Button type="button" size="sm" disabled={pending || selected.size === 0} onClick={apply}>
            {pending ? <Loader2 className="animate-spin" /> : <Check />} Update project details ({selected.size})
          </Button>
        </div>
      )}
      {changes && changes.length === 0 && <p className="mt-3 text-xs text-emerald-500">Project content already matches GitHub.</p>}
    </div>
  );
}
