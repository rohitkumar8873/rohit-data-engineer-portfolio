"use server";
import { z } from "zod";
import { assertAdmin, assertStaff } from "@/lib/auth";
import { parseList, slugify } from "@/lib/utils";
import type { ActionResult } from "@/lib/types";
import { bool, friendlyDbError, optionalText, optionalUrl, optionalUuid, refreshSite, str, syncTags } from "./_shared";

type Kind = "note" | "post";

const articleSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  slug: z
    .string()
    .trim()
    .max(200)
    .transform((v) => slugify(v)),
  summary: optionalText(1000),
  content: z.string().max(200000, "Content is too long"),
  cover_image: optionalUrl,
  category_id: optionalUuid,
  folder_id: optionalUuid,
  chapter_number: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(z.number().int("Whole number").min(0).max(9999).nullable()),
  status: z.enum(["draft", "published"]),
  flag: z.boolean(),
});

/** Create or update a note / blog post. Returns its id + slug. */
export async function saveArticle(kind: Kind, formData: FormData): Promise<ActionResult<{ id: string; slug: string }>> {
  try {
    const { supabase } = await assertStaff();
    const parsed = articleSchema.safeParse({
      title: str(formData, "title"),
      slug: str(formData, "slug") || str(formData, "title"),
      summary: str(formData, "summary"),
      content: str(formData, "content"),
      cover_image: str(formData, "cover_image"),
      category_id: str(formData, "category_id"),
      folder_id: str(formData, "folder_id"),
      chapter_number: str(formData, "chapter_number"),
      status: str(formData, "status") === "published" ? "published" : "draft",
      flag: bool(formData, "flag"),
    });
    if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
    const d = parsed.data;
    const id = str(formData, "id") || null;
    const tags = parseList(formData.get("tags")).slice(0, 15);

    const row: Record<string, unknown> =
      kind === "note"
        ? { title: d.title, slug: d.slug, summary: d.summary ?? null, content: d.content, cover_image: d.cover_image ?? null, category_id: d.category_id ?? null, folder_id: d.folder_id ?? null, chapter_number: d.folder_id ? d.chapter_number : null, status: d.status, is_pinned: d.flag }
        : { title: d.title, slug: d.slug, excerpt: d.summary ?? null, content: d.content, cover_image: d.cover_image ?? null, category_id: d.category_id ?? null, status: d.status, is_featured: d.flag };
    const table = kind === "note" ? "notes" : "blog_posts";

    const res = id
      ? await supabase.from(table).update(row).eq("id", id).select("id,slug").single()
      : await supabase.from(table).insert(row).select("id,slug").single();
    if (res.error) return { ok: false, error: /0 rows|multiple \(or no\) rows/i.test(res.error.message) ? "You can only edit your own content." : friendlyDbError(res.error.message) };

    await syncTags(supabase, kind === "note" ? "note_tags" : "blog_post_tags", kind === "note" ? "note_id" : "post_id", res.data.id, tags);
    refreshSite();
    return {
      ok: true,
      message: d.status === "published" ? "Saved and published. It is live on the site now." : "Draft saved. It is private until you publish it.",
      data: res.data,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? friendlyDbError(e.message) : "Something went wrong." };
  }
}

export async function setArticleStatus(kind: Kind, id: string, status: "draft" | "published"): Promise<ActionResult> {
  try {
    const { supabase } = await assertStaff();
    const { data, error } = await supabase.from(kind === "note" ? "notes" : "blog_posts").update({ status }).eq("id", id).select("id");
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    if (!data?.length) return { ok: false, error: "You can only change your own content." };
    refreshSite();
    return { ok: true, message: status === "published" ? "Published." : "Unpublished (now a private draft)." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function toggleArticleFlag(kind: Kind, id: string, value: boolean): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } =
      kind === "note"
        ? await supabase.from("notes").update({ is_pinned: value }).eq("id", id)
        : await supabase.from("blog_posts").update({ is_featured: value }).eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function deleteArticle(kind: Kind, id: string): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.from(kind === "note" ? "notes" : "blog_posts").delete().eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: "Deleted." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

// ---------------- Categories ----------------
const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  kind: z.enum(["note", "blog", "project"]),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

export async function saveCategory(formData: FormData): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const parsed = categorySchema.safeParse({ name: str(formData, "name"), kind: str(formData, "kind"), color: str(formData, "color") });
    if (!parsed.success) return { ok: false, error: "Enter a category name (max 80 chars)." };
    const id = str(formData, "id");
    const row = { name: parsed.data.name, kind: parsed.data.kind, color: parsed.data.color ?? null, slug: "" };
    const { error } = id ? await supabase.from("categories").update(row).eq("id", id) : await supabase.from("categories").insert(row);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: "Category saved." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: "Category deleted. Items in it are now uncategorised." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

// ---------------- Note folders ----------------
const folderSchema = z.object({
  name: z.string().trim().min(1, "Folder name is required").max(120),
  description: optionalText(1000),
  sort_order: z.coerce.number().int().min(-1000).max(1000),
});

export async function saveFolder(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const { supabase } = await assertStaff();
    const parsed = folderSchema.safeParse({
      name: str(formData, "name"),
      description: str(formData, "description"),
      sort_order: str(formData, "sort_order") || "0",
    });
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid folder", fieldErrors: parsed.error.flatten().fieldErrors };
    const id = str(formData, "id") || null;
    const row = { ...parsed.data, description: parsed.data.description ?? null };
    const res = id
      ? await supabase.from("note_folders").update(row).eq("id", id).select("id").single()
      : await supabase.from("note_folders").insert({ ...row, slug: "" }).select("id").single();
    if (res.error) return { ok: false, error: /0 rows|multiple \(or no\) rows/i.test(res.error.message) ? "You can only edit folders you created." : friendlyDbError(res.error.message) };
    refreshSite();
    return { ok: true, message: id ? "Folder updated." : "Folder created.", data: { id: res.data.id } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function deleteFolder(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.from("note_folders").delete().eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: "Folder deleted. Its notes were kept and moved to “Other notes”." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}
