import "server-only";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { slugify } from "@/lib/utils";

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

export const optionalUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || /^https?:\/\//i.test(v), "Must be an http(s) URL")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

export const optionalUuid = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(z.string().uuid().nullable())
  .nullable()
  .optional();

/** Reads a form string and normalises browser CRLF line endings to LF. */
export function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v.replace(/\r\n?/g, "\n") : "";
}
export function bool(fd: FormData, key: string) {
  const v = fd.get(key);
  return v === "on" || v === "true" || v === "1";
}

export function friendlyDbError(message: string) {
  if (/duplicate key/i.test(message)) return "An item with this name or slug already exists.";
  if (/violates check constraint/i.test(message)) return "Some values are invalid or too long.";
  if (/row-level security|permission denied/i.test(message)) return "You are not allowed to do that.";
  if (/fetch failed|ECONNREFUSED|timeout/i.test(message)) return "Database is unreachable. If the free Supabase project is paused, restore it from the dashboard.";
  return message;
}

/** Content changes are visible immediately: purges the cached public pages and their cached queries. */
export function refreshSite() {
  updateTag("content");
  revalidatePath("/", "layout");
}

/** Replaces the tags of a note or blog post. Creates missing tags. */
export async function syncTags(
  supabase: SupabaseClient,
  joinTable: "note_tags" | "blog_post_tags",
  fk: "note_id" | "post_id",
  id: string,
  names: string[],
) {
  const clean = Array.from(new Map(names.map((n) => [slugify(n), n.trim().slice(0, 50)])).entries()).filter(([s]) => s);
  await supabase.from(joinTable).delete().eq(fk, id);
  if (!clean.length) return;
  const { data: existing } = await supabase.from("tags").select("id,slug").in("slug", clean.map(([s]) => s));
  const have = new Map((existing ?? []).map((t) => [t.slug as string, t.id as string]));
  const missing = clean.filter(([s]) => !have.has(s)).map(([slug, name]) => ({ slug, name }));
  if (missing.length) {
    const { data: created, error } = await supabase.from("tags").insert(missing).select("id,slug");
    if (error) throw new Error(error.message);
    (created ?? []).forEach((t) => have.set(t.slug, t.id));
  }
  const rows = clean.map(([s]) => ({ [fk]: id, tag_id: have.get(s)! }));
  const { error } = await supabase.from(joinTable).insert(rows);
  if (error) throw new Error(error.message);
}
