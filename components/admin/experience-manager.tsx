"use client";
import { keepOnSubmit } from "@/lib/use-keep-form";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, Eye, EyeOff, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { deleteExperience, saveExperience, setExperiencePublished } from "@/app/admin/actions/experience";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "./action-button";
import { ImageField } from "./upload-button";
import { toast } from "./toast";
import { EMPLOYMENT_TYPES, LOCATION_TYPES, type Experience } from "@/lib/types";
import { experienceRange } from "@/lib/utils/experience";

function ExperienceForm({ initial, onDone }: { initial: Experience | null; onDone: () => void }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveExperience, null);
  const [current, setCurrent] = useState(initial?.is_current ?? false);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast("success", state.message ?? "Saved");
      router.refresh();
      onDone();
    } else toast("error", state.error);
  }, [state, router, onDone]);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  const m = (d?: string | null) => (d ? d.slice(0, 7) : "");
  return (
    <form onSubmit={keepOnSubmit(action)} className="space-y-4 rounded-2xl border border-violet-500/40 p-5" aria-label={initial ? "Edit experience" : "Add experience"}>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{initial ? "Edit experience" : "Add experience"}</h3>
        <Button type="button" variant="ghost" size="icon" aria-label="Cancel" onClick={onDone}><X /></Button>
      </div>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Title *" error={fe?.title?.[0]}><Input name="title" required defaultValue={initial?.title} placeholder="Data Engineer" /></Field>
        <Field label="Company *" error={fe?.company?.[0]}><Input name="company" required defaultValue={initial?.company} placeholder="Company name" /></Field>
        <Field label="Employment type">
          <Select name="employment_type" defaultValue={initial?.employment_type ?? ""}>
            <option value="">Select…</option>
            {EMPLOYMENT_TYPES.map((t) => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Location type">
          <Select name="location_type" defaultValue={initial?.location_type ?? ""}>
            <option value="">Select…</option>
            {LOCATION_TYPES.map((t) => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Location"><Input name="location" defaultValue={initial?.location ?? ""} placeholder="Bengaluru, India" /></Field>
        <Field label="Company website" error={fe?.company_url?.[0]}><Input name="company_url" defaultValue={initial?.company_url ?? ""} placeholder="https://…" /></Field>
        <Field label="Start month *" error={fe?.start?.[0]}><Input type="month" name="start" required defaultValue={m(initial?.start_date)} /></Field>
        <Field label="End month" error={fe?.end?.[0]}><Input type="month" name="end" disabled={current} defaultValue={m(initial?.end_date)} /></Field>
      </div>
      <Checkbox name="is_current" label="I currently work in this role" checked={current} onChange={(e) => setCurrent(e.target.checked)} />
      <Field label="Description (Markdown)" hint="Responsibilities and achievements. Use “- ” for bullet points.">
        <Textarea name="description" rows={6} defaultValue={initial?.description ?? ""} />
      </Field>
      <Field label="Skills" hint="Comma separated, e.g. PySpark, Azure Databricks, SQL"><Input name="skills" defaultValue={initial?.skills.join(", ") ?? ""} /></Field>
      <div className="grid gap-4 md:grid-cols-2">
        <ImageField name="logo_url" label="Company logo (optional)" folder="experience" defaultValue={initial?.logo_url} />
        <Field label="Sort order" hint="Only used to order roles that start in the same month."><Input type="number" name="sort_order" defaultValue={initial?.sort_order ?? 0} /></Field>
      </div>
      <Checkbox name="is_published" label="Show on the website" defaultChecked={initial?.is_published ?? true} />
      <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Save />} {initial ? "Save changes" : "Add experience"}</Button>
    </form>
  );
}

export function ExperienceManager({ items }: { items: Experience[] }) {
  const [editing, setEditing] = useState<Experience | "new" | null>(null);
  const close = () => setEditing(null);
  return (
    <div className="space-y-4">
      {editing === null && (
        <Button type="button" onClick={() => setEditing("new")}><Plus /> Add experience</Button>
      )}
      {editing === "new" && <ExperienceForm initial={null} onDone={close} />}
      {items.length === 0 && editing === null && <p className="text-sm text-muted-foreground">No experience added yet.</p>}
      <ul className="space-y-3">
        {items.map((x) =>
          editing !== "new" && editing?.id === x.id ? (
            <li key={x.id}><ExperienceForm initial={x} onDone={close} /></li>
          ) : (
            <li key={x.id} className={`flex flex-wrap items-start gap-4 rounded-xl border border-border p-4 ${x.is_published ? "" : "opacity-60"}`}>
              {x.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={x.logo_url} alt="" className="h-12 w-12 rounded-lg border border-border object-contain" />
              ) : (
                <span className="grid h-12 w-12 place-items-center rounded-lg bg-violet-500/10 text-violet-500"><Briefcase className="h-5 w-5" /></span>
              )}
              <div className="mr-auto min-w-0">
                <p className="font-medium">{x.title} {!x.is_published && <Badge variant="secondary" className="ml-1">hidden</Badge>}</p>
                <p className="text-sm">{[x.company, x.employment_type].filter(Boolean).join(" · ")}</p>
                <p className="text-xs text-muted-foreground">{experienceRange(x)}{x.location ? ` · ${x.location}` : ""}{x.location_type ? ` · ${x.location_type}` : ""}</p>
              </div>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" size="icon" aria-label={`Edit ${x.title}`} title="Edit" onClick={() => setEditing(x)}><Pencil /></Button>
                <ActionButton variant="ghost" size="icon" title={x.is_published ? "Hide" : "Show"} aria-label={x.is_published ? "Hide" : "Show"} action={setExperiencePublished.bind(null, x.id, !x.is_published)}>
                  {x.is_published ? <EyeOff /> : <Eye />}
                </ActionButton>
                <ActionButton variant="ghost" size="icon" aria-label={`Delete ${x.title}`} title="Delete" confirm={`Delete “${x.title}” at ${x.company}?`} action={deleteExperience.bind(null, x.id)}>
                  <Trash2 className="text-red-500" />
                </ActionButton>
              </div>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
