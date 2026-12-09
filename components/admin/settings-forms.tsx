"use client";
import { useActionState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { saveProfile, saveSettings, saveSkill, deleteSkill } from "@/app/admin/actions/profile";
import { saveCategory, deleteCategory } from "@/app/admin/actions/content";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { ImageField } from "./upload-button";
import { toast } from "./toast";
import type { ActionResult, Category, Profile, SiteSettings, Skill } from "@/lib/types";

function useToastResult(state: ActionResult | null) {
  const router = useRouter();
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast("success", state.message ?? "Saved");
      router.refresh();
    } else toast("error", state.error);
  }, [state, router]);
}

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState(saveProfile, null);
  useToastResult(state);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  const t = (name: keyof Profile, label: string, rows = 0, hint?: string) => (
    <Field label={label} hint={hint} error={fe?.[name]?.[0]}>
      {rows ? <Textarea name={name} rows={rows} defaultValue={(profile[name] as string) ?? ""} /> : <Input name={name} defaultValue={(profile[name] as string) ?? ""} />}
    </Field>
  );
  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        {t("full_name", "Name")}
        {t("headline", "Professional title / headline")}
        {t("public_email", "Public email", 0, "Shown on the contact page.")}
        {t("location", "Location")}
        {t("company", "Company")}
        {t("university", "University")}
      </div>
      {t("intro", "Short introduction", 2, "Shown on the home and about pages.")}
      {t("about", "About (Markdown)", 6)}
      {t("education", "Education (Markdown)", 3)}
      {t("work_experience", "Work experience (Markdown)", 6)}
      {t("career_journey", "Career journey (Markdown)", 5)}
      {t("goals", "Professional goals (Markdown)", 4)}
      <Field label="Technical interests" hint="Comma separated">
        <Input name="interests" defaultValue={profile.interests.join(", ")} />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        {t("github_url", "GitHub URL")}
        {t("linkedin_url", "LinkedIn URL")}
        {t("twitter_url", "X / Twitter URL")}
        {t("website_url", "Website URL")}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <ImageField name="avatar_url" label="Profile image" folder="profile" defaultValue={profile.avatar_url} />
        <ImageField name="resume_url" label="Resume (PDF)" folder="resume" accept="application/pdf" defaultValue={profile.resume_url} hint="Powers the “Download Resume” button. Max 5 MB." />
      </div>
      <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Save />} Save profile</Button>
    </form>
  );
}

export function SiteSettingsForm({ settings }: { settings: SiteSettings }) {
  const [state, action, pending] = useActionState(saveSettings, null);
  useToastResult(state);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Site title" error={fe?.site_title?.[0]}><Input name="site_title" defaultValue={settings.site_title} /></Field>
        <Field label="GitHub username" error={fe?.github_username?.[0]}><Input name="github_username" defaultValue={settings.github_username} /></Field>
      </div>
      <Field label="Site description (SEO)"><Textarea name="site_description" rows={2} defaultValue={settings.site_description} /></Field>
      <Field label="Hero greeting"><Input name="hero_greeting" defaultValue={settings.hero_greeting} /></Field>
      <Field label="Hero tagline"><Textarea name="hero_tagline" rows={2} defaultValue={settings.hero_tagline} /></Field>
      <Field label="Typing effect phrases" hint="One per line"><Textarea name="typing_phrases" rows={4} defaultValue={settings.typing_phrases.join("\n")} /></Field>
      <Field label="Footer text"><Input name="footer_text" defaultValue={settings.footer_text ?? ""} /></Field>
      <Checkbox name="show_github_stats" label="Show live GitHub statistics on the home page" defaultChecked={settings.show_github_stats} />
      <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Save />} Save settings</Button>
    </form>
  );
}

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult>, form?: HTMLFormElement) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        if (r.message) toast("success", r.message);
        form?.reset();
        router.refresh();
      } else toast("error", r.error);
    });
  return { pending, run };
}

export function SkillsManager({ skills }: { skills: Skill[] }) {
  const { pending, run } = useRun();
  return (
    <div className="space-y-4">
      <ul className="flex flex-wrap gap-2">
        {skills.map((s) => (
          <li key={s.id} className="flex items-center gap-2 rounded-full border border-border py-1 pl-3 pr-1 text-sm">
            {s.name} <span className="text-xs text-muted-foreground">{s.group_name}</span>
            <button aria-label={`Remove ${s.name}`} disabled={pending} onClick={() => run(() => deleteSkill(s.id))} className="rounded-full p-1 text-muted-foreground hover:bg-red-500/10 hover:text-red-500">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          run(() => saveSkill(new FormData(form)), form);
        }}
      >
        <Input name="name" placeholder="Skill, e.g. Unity Catalog" className="max-w-xs" required />
        <Input name="group_name" placeholder="Group, e.g. Platforms" className="max-w-xs" />
        <Button type="submit" variant="outline" disabled={pending}><Plus /> Add skill</Button>
      </form>
    </div>
  );
}

export function CategoriesManager({ categories }: { categories: Category[] }) {
  const { pending, run } = useRun();
  const groups: Category["kind"][] = ["note", "blog", "project"];
  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <div key={g}>
          <p className="mb-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">{g} categories</p>
          <ul className="flex flex-wrap gap-2">
            {categories.filter((c) => c.kind === g).map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-full border border-border py-1 pl-3 pr-1 text-sm">
                <span className="h-2 w-2 rounded-full" style={{ background: c.color ?? "#8b5cf6" }} /> {c.name}
                <button aria-label={`Delete ${c.name}`} disabled={pending} onClick={() => window.confirm(`Delete category “${c.name}”? Items keep existing but become uncategorised.`) && run(() => deleteCategory(c.id))} className="rounded-full p-1 text-muted-foreground hover:bg-red-500/10 hover:text-red-500">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          run(() => saveCategory(new FormData(form)), form);
        }}
      >
        <Input name="name" placeholder="New category name" className="max-w-xs" required maxLength={80} />
        <Select name="kind" className="w-36" defaultValue="note">
          <option value="note">Notes</option>
          <option value="blog">Blog</option>
          <option value="project">Projects</option>
        </Select>
        <input type="color" name="color" defaultValue="#8b5cf6" className="h-10 w-12 rounded-lg border border-input bg-transparent" aria-label="Colour" />
        <Button type="submit" variant="outline" disabled={pending}><Plus /> Add category</Button>
      </form>
    </div>
  );
}
