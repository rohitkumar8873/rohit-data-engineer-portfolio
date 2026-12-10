"use server";
import { assertAdmin } from "@/lib/auth";
import { MEDIA_BUCKET } from "@/lib/env";
import type { ActionResult } from "@/lib/types";
import { friendlyDbError, refreshSite } from "./_shared";

/** Path inside our media bucket for one of its public URLs, else null. */
function bucketPath(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${MEDIA_BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length).split("?")[0]);
}

/**
 * Sets (or clears, with url = null) the profile photo or resume and deletes the
 * file it replaces from storage, so replacing a resume never wastes quota.
 */
export async function setProfileFile(kind: "photo" | "resume", url: string | null, filename?: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await assertAdmin();
    if (url !== null) {
      if (!/^https?:\/\//i.test(url) || url.length > 2000) return { ok: false, error: "Invalid file URL." };
      const path = bucketPath(url) ?? new URL(url).pathname;
      if (kind === "resume" && !/\.pdf$/i.test(path)) return { ok: false, error: "The resume must be a PDF file." };
      if (kind === "photo" && !/\.(png|jpe?g|webp|gif)$/i.test(path)) return { ok: false, error: "The photo must be a PNG, JPG, WebP or GIF image." };
    }
    const column = kind === "photo" ? "avatar_url" : "resume_url";
    const { data: current } = await supabase.from("profiles").select(column).eq("id", user.id).single();
    const oldUrl = (current as Record<string, string | null> | null)?.[column] ?? null;

    const row: Record<string, unknown> = { [column]: url };
    if (kind === "resume") {
      row.resume_updated_at = url ? new Date().toISOString() : null;
      row.resume_filename = url ? (filename ?? "").slice(0, 200) || null : null;
    }
    const { error } = await supabase.from("profiles").update(row).eq("id", user.id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };

    const oldPath = bucketPath(oldUrl);
    if (oldPath && oldUrl !== url) await supabase.storage.from(MEDIA_BUCKET).remove([oldPath]);

    refreshSite();
    const what = kind === "photo" ? "Profile photo" : "Resume";
    return { ok: true, message: url ? `${what} updated. It is live now.` : `${what} removed.` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}
