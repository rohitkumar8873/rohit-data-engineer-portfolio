"use server";
import { assertStaff } from "@/lib/auth";
import { MEDIA_BUCKET } from "@/lib/env";
import type { ActionResult } from "@/lib/types";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
};
const EDITOR_FOLDERS = new Set(["notes", "blogs", "projects"]);
const FOLDERS = new Set(["notes", "blogs", "projects", "certifications", "profile", "resume", "experience"]);

/** Magic-number check so a renamed file can't pretend to be an image. */
function sniff(buf: Uint8Array): string | null {
  const b = (i: number) => buf[i];
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return "image/png";
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return "image/jpeg";
  if (b(0) === 0x47 && b(1) === 0x49 && b(2) === 0x46) return "image/gif";
  if (b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 && b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50) return "image/webp";
  if (b(0) === 0x25 && b(1) === 0x50 && b(2) === 0x44 && b(3) === 0x46) return "application/pdf";
  return null;
}

export async function uploadMedia(formData: FormData): Promise<ActionResult<{ url: string; path: string }>> {
  try {
    const { supabase, isSuperAdmin } = await assertStaff();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") ?? "notes");
    const folder = FOLDERS.has(folderRaw) ? folderRaw : "notes";
    if (!isSuperAdmin && !EDITOR_FOLDERS.has(folder)) return { ok: false, error: "Editors can upload images for notes, blogs and projects only." };
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a file to upload." };
    if (file.size > MAX_BYTES) return { ok: false, error: "File is larger than 5 MB (free-tier friendly limit). Compress it first." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniff(bytes);
    if (!type || !TYPES[type]) return { ok: false, error: "Only PNG, JPEG, WebP, GIF images or PDF files are allowed." };
    const path = `${folder}/${new Date().toISOString().slice(0, 10)}-${crypto.randomUUID()}.${TYPES[type]}`;
    const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, bytes, { contentType: type, upsert: false, cacheControl: "31536000" });
    if (error) {
      if (/exceeded|quota|limit/i.test(error.message)) return { ok: false, error: "Storage limit reached on the Supabase free plan (1 GB). Delete unused files first." };
      return { ok: false, error: error.message };
    }
    const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
    return { ok: true, data: { url: data.publicUrl, path } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Upload failed" };
  }
}
