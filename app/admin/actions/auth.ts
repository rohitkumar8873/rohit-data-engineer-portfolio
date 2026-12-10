"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/env";
import type { ActionResult } from "@/lib/types";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/admin/") && !n.startsWith("//") ? n : "/admin/dashboard";
}

export async function login(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { ok: false, error: "Enter a valid email and password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Generic message: do not reveal whether the email exists.
    const rate = /rate|too many/i.test(error.message);
    return { ok: false, error: rate ? "Too many attempts. Please wait a few minutes and try again." : "Invalid email or password." };
  }
  const { data: role } = await supabase.rpc("my_role");
  if (role !== "admin" && role !== "editor") {
    await supabase.auth.signOut();
    return { ok: false, error: "This account does not have administrator access." };
  }
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login?signed_out=1");
}

export async function requestPasswordReset(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const email = z.string().trim().toLowerCase().email().max(254).safeParse(formData.get("email"));
  if (!email.success) return { ok: false, error: "Enter a valid email address." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${SITE_URL}/auth/confirm?next=/admin/reset-password`,
  });
  if (error && /rate|too many|security purposes/i.test(error.message)) {
    return { ok: false, error: "Too many reset requests. Supabase limits auth emails on the free plan — please wait and try again later." };
  }
  if (error) console.error("[reset]", error.message);
  // Same message whether or not the account exists.
  return { ok: true, message: "If that email is registered, a password reset link is on its way. Check your inbox and spam folder." };
}
