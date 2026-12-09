"use server";
import { z } from "zod";
import { assertAdmin } from "@/lib/auth";
import { parseList } from "@/lib/utils";
import type { ActionResult } from "@/lib/types";
import { bool, friendlyDbError, optionalText, optionalUrl, refreshSite, str } from "./_shared";

const profileSchema = z.object({
  full_name: z.string().trim().min(1).max(120),
  headline: optionalText(300),
  intro: optionalText(2000),
  about: optionalText(20000),
  education: optionalText(5000),
  university: optionalText(200),
  company: optionalText(200),
  work_experience: optionalText(20000),
  career_journey: optionalText(20000),
  goals: optionalText(10000),
  location: optionalText(120),
  interests: z.array(z.string().max(60)).max(40),
  avatar_url: optionalUrl,
  resume_url: optionalUrl,
  github_url: optionalUrl,
  linkedin_url: optionalUrl,
  twitter_url: optionalUrl,
  website_url: optionalUrl,
  public_email: z
    .string()
    .trim()
    .max(254)
    .refine((v) => v === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Invalid email")
    .transform((v) => (v === "" ? null : v)),
});

export async function saveProfile(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const { supabase, user } = await assertAdmin();
    const keys = Object.keys(profileSchema.shape) as (keyof typeof profileSchema.shape)[];
    const input: Record<string, unknown> = {};
    for (const k of keys) input[k] = k === "interests" ? parseList(formData.get(k)) : str(formData, k);
    const parsed = profileSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
    const row = Object.fromEntries(Object.entries(parsed.data).map(([k, v]) => [k, v === undefined ? null : v]));
    const { error } = await supabase.from("profiles").update(row).eq("id", user.id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: "Profile saved. Changes are live." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

const settingsSchema = z.object({
  site_title: z.string().trim().min(1).max(120),
  site_description: z.string().trim().min(1).max(300),
  hero_greeting: z.string().trim().min(1).max(120),
  hero_tagline: z.string().trim().min(1).max(300),
  typing_phrases: z.array(z.string().max(80)).min(1).max(12),
  github_username: z.string().trim().regex(/^[A-Za-z0-9-]{1,39}$/, "Invalid GitHub username"),
  show_github_stats: z.boolean(),
  auto_publish_synced_repos: z.boolean(),
  footer_text: optionalText(300),
});

export async function saveSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const parsed = settingsSchema.safeParse({
      site_title: str(formData, "site_title"),
      site_description: str(formData, "site_description"),
      hero_greeting: str(formData, "hero_greeting"),
      hero_tagline: str(formData, "hero_tagline"),
      typing_phrases: parseList(formData.get("typing_phrases")),
      github_username: str(formData, "github_username"),
      show_github_stats: bool(formData, "show_github_stats"),
      auto_publish_synced_repos: false,
      footer_text: str(formData, "footer_text"),
    });
    if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
    const { error } = await supabase.from("site_settings").update(parsed.data).eq("id", 1);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: "Settings saved." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

// ---------------- Skills ----------------
export async function saveSkill(formData: FormData): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const parsed = z
      .object({ name: z.string().trim().min(1).max(80), group_name: z.string().trim().min(1).max(80), sort_order: z.coerce.number().int().min(0).max(1000) })
      .safeParse({ name: str(formData, "name"), group_name: str(formData, "group_name") || "Data Engineering", sort_order: str(formData, "sort_order") || "0" });
    if (!parsed.success) return { ok: false, error: "Enter a skill name and group." };
    const id = str(formData, "id");
    const { error } = id ? await supabase.from("skills").update(parsed.data).eq("id", id) : await supabase.from("skills").insert(parsed.data);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: "Skill saved." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function deleteSkill(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.from("skills").delete().eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

// ---------------- Certifications ----------------
const date = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use YYYY-MM-DD")
  .transform((v) => (v === "" ? null : v));

const certSchema = z.object({
  name: z.string().trim().min(1).max(200),
  issuer: z.string().trim().min(1).max(200),
  status: z.enum(["earned", "in_progress", "planned"]),
  issue_date: date,
  expiry_date: date,
  credential_id: optionalText(200),
  verification_url: optionalUrl,
  image_url: optionalUrl,
  description: optionalText(2000),
  is_published: z.boolean(),
  sort_order: z.coerce.number().int().min(0).max(1000),
});

export async function saveCertification(formData: FormData): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const parsed = certSchema.safeParse({
      name: str(formData, "name"),
      issuer: str(formData, "issuer"),
      status: str(formData, "status") || "earned",
      issue_date: str(formData, "issue_date"),
      expiry_date: str(formData, "expiry_date"),
      credential_id: str(formData, "credential_id"),
      verification_url: str(formData, "verification_url"),
      image_url: str(formData, "image_url"),
      description: str(formData, "description"),
      is_published: bool(formData, "is_published"),
      sort_order: str(formData, "sort_order") || "0",
    });
    if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
    const row = Object.fromEntries(Object.entries(parsed.data).map(([k, v]) => [k, v === undefined ? null : v]));
    const id = str(formData, "id");
    const { error } = id ? await supabase.from("certifications").update(row).eq("id", id) : await supabase.from("certifications").insert(row);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: "Certification saved." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function deleteCertification(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.from("certifications").delete().eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

// ---------------- Contact messages ----------------
export async function setMessageRead(id: string, is_read: boolean): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.from("contact_messages").update({ is_read }).eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function deleteMessage(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.from("contact_messages").delete().eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}
