"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdmin } from "@/lib/auth";
import type { ActionResult } from "@/lib/types";
import { str } from "./_shared";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(254),
  name: z.string().trim().min(1, "Enter the editor's name").max(120),
});

export async function addEditor(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const parsed = schema.safeParse({ email: str(formData, "email"), name: str(formData, "name") });
    if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
    const { error } = await supabase.rpc("add_editor", { p_email: parsed.data.email, p_name: parsed.data.name });
    if (error) {
      if (error.message.includes("is_super_admin")) return { ok: false, error: "That email is the super admin." };
      return { ok: false, error: error.message };
    }
    revalidatePath("/admin/team");
    return { ok: true, message: `${parsed.data.name} is now an editor.` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function removeEditor(email: string): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.rpc("remove_editor", { p_email: email });
    if (error) return { ok: false, error: error.message };
    revalidatePath("/admin/team");
    return { ok: true, message: "Editor access removed. Their content stays on the site." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}
