"use server";
import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth";
import type { ActionResult } from "@/lib/types";
import { friendlyDbError } from "./_shared";

export async function setSuggestionRead(id: string, value: boolean): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.from("suggestions").update({ is_read: value }).eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    revalidatePath("/admin", "layout");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function deleteSuggestion(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.from("suggestions").delete().eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Suggestion deleted." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}
