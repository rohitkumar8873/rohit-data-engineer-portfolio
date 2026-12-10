"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ExternalLink, Loader2, Save, Trash2, X } from "lucide-react";
import { deleteProject, saveProject } from "@/app/admin/actions/projects";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { ImageField, UploadButton } from "./upload-button";
import { MarkdownEditor } from "./markdown-editor";
import { toast } from "./toast";
import type { Category, Project } from "@/lib/types";
import { slugify } from "@/lib/utils";
import { RepoRefreshPanel } from "./repo-refresh";

const LONG_FIELDS: { key: keyof Project; label: string; hint: string }[] = [
  { key: "business_problem", label: "Business problem", hint: "What problem does this solve, for whom?" },
  { key: "architecture", label: "Architecture", hint: "Describe the design. You can add a ```mermaid diagram." },
  { key: "data_ingestion", label: "Data ingestion", hint: "Sources, formats, batch/streaming, tools." },
  { key: "transformations", label: "Transformations", hint: "Bronze → Silver → Gold logic, joins, aggregations." },
  { key: "data_quality", label: "Data quality", hint: "Validation rules, expectations, deduplication, tests." },
  { key: "key_features", label: "Key features", hint: "Bullet list of the main features." },
  { key: "implementation", label: "Implementation details", hint: "Code snippets, setup, notable decisions." },
  { key: "future_improvements", label: "Future improvements", hint: "What you'd add next." },
];

export function ProjectForm({ project, categories, isSuperAdmin = true }: { project: Partial<Project>; categories: Category[]; isSuperAdmin?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState(project.title ?? "");
  const [slug, setSlug] = useState(project.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(project.id));
  const [long, setLong] = useState<Record<string, string>>(Object.fromEntries(LONG_FIELDS.map((f) => [f.key, (project[f.key] as string | null) ?? ""])));
  const [shots, setShots] = useState<string[]>(project.screenshots ?? []);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [open, setOpen] = useState<string | null>("business_problem");

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("slug", slug || slugify(title));
    for (const [k, v] of Object.entries(long)) fd.set(k, v);
    fd.set("screenshots", shots.join("\n"));
    if (project.id) fd.set("id", project.id);
    start(async () => {
      const res = await saveProject(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast("error", res.error);
        return;
      }
      setErrors({});
      toast("success", res.message ?? "Saved");
      if (!project.id && res.data) router.replace(`/admin/projects/${res.data.id}`);
      else router.refresh();
    });
  };

  const err = (k: string) => errors[k]?.[0];

  return (
    <div className="space-y-8">
      {isSuperAdmin && project.id && project.source === "github" && <RepoRefreshPanel projectId={project.id} lastSynced={project.last_synced_at ?? null} fullName={project.github_full_name ?? null} />}
      <form onSubmit={onSubmit} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-5">
            <Field label="Project name" error={err("title")}>
              <Input
                name="title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!slugTouched) setSlug(slugify(e.target.value));
                }}
                required
                maxLength={200}
              />
            </Field>
            <Field label="Description / overview" error={err("description")} hint="Short summary shown on project cards.">
              <Textarea name="description" defaultValue={project.description ?? ""} rows={3} maxLength={2000} />
            </Field>
            <Field label="Technology stack" hint="Comma separated. Add custom technologies freely." error={err("tech_stack")}>
              <Input name="tech_stack" defaultValue={(project.tech_stack ?? []).join(", ")} />
            </Field>
          </div>
          <div className="glass space-y-4 rounded-2xl p-4">
            <Field label="Slug (URL)" hint={`/projects/${slug || "…"}`}>
              <Input value={slug} onChange={(e) => { setSlugTouched(true); setSlug(slugify(e.target.value)); }} />
            </Field>
            <Field label="Category">
              <Select name="category_id" defaultValue={project.category_id ?? ""}>
                <option value="">— None —</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="GitHub repository URL" error={err("github_url")}>
              <Input name="github_url" defaultValue={project.github_url ?? ""} placeholder="https://github.com/rohitkumar8873/…" />
            </Field>
            <Field label="Live demo URL" error={err("demo_url")}>
              <Input name="demo_url" defaultValue={project.demo_url ?? ""} placeholder="https://…" />
            </Field>
            <Field label="Sort order" hint="Lower numbers appear first.">
              <Input name="sort_order" type="number" defaultValue={project.sort_order ?? 0} />
            </Field>
            <Checkbox name="is_published" label="Published (visible on site)" defaultChecked={project.is_published ?? false} />
            {isSuperAdmin ? (
              <Checkbox name="is_featured" label="Featured on home page" defaultChecked={project.is_featured ?? false} />
            ) : (
              project.is_featured && <input type="hidden" name="is_featured" value="on" />
            )}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <ImageField name="cover_image" label="Cover image" folder="projects" defaultValue={project.cover_image} />
          <ImageField name="architecture_diagram_url" label="Architecture diagram" folder="projects" defaultValue={project.architecture_diagram_url} hint="Upload a PNG/JPG/WebP diagram (max 5 MB)." />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Screenshots</span>
            <UploadButton folder="projects" label="Add screenshot" onUploaded={(u) => setShots((s) => [...s, u])} />
          </div>
          {shots.length === 0 ? (
            <p className="text-xs text-muted-foreground">No screenshots yet.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {shots.map((s, i) => (
                <div key={s + i} className="group relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s} alt="" className="h-28 w-full rounded-lg border border-border object-cover" />
                  <button type="button" aria-label="Remove screenshot" onClick={() => setShots((x) => x.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-md bg-black/60 p-1 text-white opacity-0 group-hover:opacity-100">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
          {err("screenshots") && <p className="text-xs text-red-500">{err("screenshots")}</p>}
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium">Project write-up (Markdown — styled automatically on the project page)</p>
          {LONG_FIELDS.map((f) => (
            <div key={f.key} className="glass rounded-xl">
              <button type="button" onClick={() => setOpen(open === f.key ? null : (f.key as string))} className="flex w-full items-center justify-between p-4 text-left text-sm font-medium">
                <span>
                  {f.label} {long[f.key as string]?.trim() ? <span className="ml-2 text-xs text-emerald-500">● filled</span> : <span className="ml-2 text-xs text-muted-foreground">empty</span>}
                </span>
                <span className="text-muted-foreground">{open === f.key ? "−" : "+"}</span>
              </button>
              {open === f.key && (
                <div className="space-y-2 px-4 pb-4">
                  <p className="text-xs text-muted-foreground">{f.hint}</p>
                  <MarkdownEditor value={long[f.key as string]} onChange={(v) => setLong((s) => ({ ...s, [f.key]: v }))} folder="projects" rows={12} />
                  {err(f.key as string) && <p className="text-xs text-red-500">{err(f.key as string)}</p>}
                </div>
              )}
            </div>
          ))}
        </div>

        {project.readme && (
          <details className="glass rounded-xl p-4 text-sm">
            <summary className="cursor-pointer font-medium">README from GitHub (read-only reference)</summary>
            <Textarea readOnly value={project.readme} rows={14} className="mt-3 font-mono text-xs" />
          </details>
        )}

        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-2 border-t border-border bg-background/80 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />} Save project
          </Button>
          {project.id && project.is_published && project.slug && (
            <Link href={`/projects/${project.slug}`} target="_blank" className="inline-flex items-center gap-1 text-sm text-violet-500 hover:underline">
              View live <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
          {isSuperAdmin && project.id && (
            <Button
              type="button"
              variant="destructive"
              className="ml-auto"
              disabled={pending}
              onClick={() => {
                if (!window.confirm(`Delete “${title}” from the portfolio? The GitHub repository is not affected.`)) return;
                start(async () => {
                  const r = await deleteProject(project.id!);
                  if (r.ok) {
                    toast("success", r.message ?? "Deleted");
                    router.replace("/admin/projects");
                  } else toast("error", r.error);
                });
              }}
            >
              <Trash2 /> Delete
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
