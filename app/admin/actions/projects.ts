"use server";
import { z } from "zod";
import { assertAdmin, assertStaff } from "@/lib/auth";
import { parseList, slugify } from "@/lib/utils";
import type { ActionResult } from "@/lib/types";
import { bool, friendlyDbError, optionalText, optionalUrl, optionalUuid, refreshSite, str } from "./_shared";

const urlList = z.array(z.string().url().refine((u) => /^https?:\/\//.test(u), "http(s) only")).max(20);

// Blank rows (no title, no text) are dropped; a row with text needs a title.
const customSections = z.preprocess(
  (v) =>
    Array.isArray(v)
      ? v.filter((c) => c && typeof c === "object" && (String((c as { title?: unknown }).title ?? "").trim() || String((c as { body?: unknown }).body ?? "").trim()))
      : v,
  z
    .array(
      z.object({
        title: z.string().trim().min(1, "Every custom section needs a title").max(120),
        body: z.string().trim().max(20000),
      }),
    )
    .max(20, "At most 20 custom sections"),
);

function parseJson(v: FormDataEntryValue | null): unknown {
  if (typeof v !== "string" || !v.trim()) return [];
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
}

const projectSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  slug: z.string().trim().max(200).transform(slugify),
  description: optionalText(2000),
  business_problem: optionalText(20000),
  architecture: optionalText(20000),
  data_ingestion: optionalText(20000),
  transformations: optionalText(20000),
  data_quality: optionalText(20000),
  implementation: optionalText(50000),
  key_features: optionalText(20000),
  future_improvements: optionalText(20000),
  in_scope: optionalText(20000),
  out_of_scope: optionalText(20000),
  assumptions: optionalText(20000),
  phases: optionalText(50000),
  security_notes: optionalText(20000),
  project_structure: optionalText(20000),
  custom_sections: customSections,
  tech_stack: z.array(z.string().max(60)).max(40),
  screenshots: urlList,
  architecture_diagram_url: optionalUrl,
  cover_image: optionalUrl,
  github_url: optionalUrl,
  demo_url: optionalUrl,
  category_id: optionalUuid,
  is_featured: z.boolean(),
  is_published: z.boolean(),
  sort_order: z.coerce.number().int().min(-1000).max(1000),
});

export async function saveProject(formData: FormData): Promise<ActionResult<{ id: string; slug: string }>> {
  try {
    const { supabase } = await assertStaff();
    const parsed = projectSchema.safeParse({
      title: str(formData, "title"),
      slug: str(formData, "slug") || str(formData, "title"),
      description: str(formData, "description"),
      business_problem: str(formData, "business_problem"),
      architecture: str(formData, "architecture"),
      data_ingestion: str(formData, "data_ingestion"),
      transformations: str(formData, "transformations"),
      data_quality: str(formData, "data_quality"),
      implementation: str(formData, "implementation"),
      key_features: str(formData, "key_features"),
      future_improvements: str(formData, "future_improvements"),
      in_scope: str(formData, "in_scope"),
      out_of_scope: str(formData, "out_of_scope"),
      assumptions: str(formData, "assumptions"),
      phases: str(formData, "phases"),
      security_notes: str(formData, "security_notes"),
      project_structure: str(formData, "project_structure"),
      custom_sections: parseJson(formData.get("custom_sections")),
      tech_stack: parseList(formData.get("tech_stack")),
      screenshots: parseList(formData.get("screenshots")),
      architecture_diagram_url: str(formData, "architecture_diagram_url"),
      cover_image: str(formData, "cover_image"),
      github_url: str(formData, "github_url"),
      demo_url: str(formData, "demo_url"),
      category_id: str(formData, "category_id"),
      is_featured: bool(formData, "is_featured"),
      is_published: bool(formData, "is_published"),
      sort_order: str(formData, "sort_order") || "0",
    });
    if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
    const id = str(formData, "id") || null;
    const row = Object.fromEntries(Object.entries(parsed.data).map(([k, v]) => [k, v === undefined ? null : v]));
    const res = id
      ? await supabase.from("projects").update(row).eq("id", id).select("id,slug").single()
      : await supabase.from("projects").insert({ ...row, source: "manual" }).select("id,slug").single();
    if (res.error) return { ok: false, error: /0 rows|multiple \(or no\) rows/i.test(res.error.message) ? "You can only edit your own projects." : friendlyDbError(res.error.message) };
    refreshSite();
    return { ok: true, message: parsed.data.is_published ? "Saved. The project is live." : "Saved as unpublished.", data: res.data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? friendlyDbError(e.message) : "Something went wrong." };
  }
}

export async function setProjectFlag(id: string, field: "is_published" | "is_featured", value: boolean): Promise<ActionResult> {
  try {
    const { supabase, isSuperAdmin } = await assertStaff();
    if (field === "is_featured" && !isSuperAdmin) return { ok: false, error: "Only the super admin can feature projects." };
    const { data, error } = await supabase.from("projects").update({ [field]: value }).eq("id", id).select("id");
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    if (!data?.length) return { ok: false, error: "You can only change your own projects." };
    refreshSite();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function deleteProject(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: "Project deleted from the portfolio (the GitHub repository is untouched)." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}
