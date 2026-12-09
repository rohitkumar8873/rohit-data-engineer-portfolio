"use server";
import { z } from "zod";
import { createPublicClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(120),
  email: z.string().trim().email("Please enter a valid email").max(254),
  subject: z.string().trim().max(200).optional(),
  message: z.string().trim().min(5, "Message is too short").max(5000, "Message is too long"),
});

export async function sendContactMessage(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  // Honeypot: bots fill hidden fields.
  if (formData.get("company_website")) return { ok: true, message: "Thanks! Your message has been received." };

  const parsed = schema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    subject: formData.get("subject") || undefined,
    message: formData.get("message"),
  });
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };

  const { error } = await createPublicClient().from("contact_messages").insert(parsed.data);
  if (error) {
    if (error.message.includes("rate_limited")) return { ok: false, error: "Too many messages. Please try again in an hour or email me directly." };
    console.error("[contact]", error);
    return { ok: false, error: "Could not send your message right now. Please email me directly." };
  }
  return { ok: true, message: "Thanks! Your message has been received. I'll get back to you soon." };
}
