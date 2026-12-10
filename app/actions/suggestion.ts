"use server";
import { z } from "zod";
import { createPublicClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

const schema = z.object({
  content_type: z.enum(["note", "blog", "project"]),
  content_id: z.string().uuid(),
  name: z.string().trim().min(1, "Please enter your name").max(120),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((v) => v === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Please enter a valid email")
    .transform((v) => (v === "" ? null : v)),
  message: z.string().trim().min(5, "Suggestion is too short").max(3000, "Suggestion is too long (3,000 characters max)"),
});

export async function sendSuggestion(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  if (formData.get("company_website")) return { ok: true, message: "Thanks for the suggestion!" };
  const parsed = schema.safeParse({
    content_type: formData.get("content_type"),
    content_id: formData.get("content_id"),
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    message: formData.get("message") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
  const { error } = await createPublicClient().from("suggestions").insert(parsed.data);
  if (error) {
    if (error.message.includes("rate_limited")) return { ok: false, error: "Too many suggestions right now. Please try again in an hour." };
    if (error.message.includes("content_not_found")) return { ok: false, error: "This page is no longer available." };
    console.error("[suggestion]", error);
    return { ok: false, error: "Could not send your suggestion right now. Please try again later." };
  }
  return { ok: true, message: "Thanks! Your suggestion was sent to Rohit for review." };
}
