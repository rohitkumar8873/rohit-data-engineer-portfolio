"use server";
import { z } from "zod";
import { assertAdmin } from "@/lib/auth";
import { parseList } from "@/lib/utils";
import { EMPLOYMENT_TYPES, LOCATION_TYPES, type ActionResult } from "@/lib/types";
import { bool, friendlyDbError, optionalText, optionalUrl, refreshSite, str } from "./_shared";

const month = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}$/, "Pick a month");

const schema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(150),
    company: z.string().trim().min(1, "Company is required").max(150),
    company_url: optionalUrl,
    logo_url: optionalUrl,
    employment_type: z.enum(EMPLOYMENT_TYPES).nullable(),
    location: optionalText(150),
    location_type: z.enum(LOCATION_TYPES).nullable(),
    start: month,
    end: month.nullable(),
    is_current: z.boolean(),
    description: optionalText(10000),
    skills: z.array(z.string().max(60)).max(30),
    sort_order: z.coerce.number().int().min(-1000).max(1000),
    is_published: z.boolean(),
  })
  .refine((v) => v.is_current || v.end, { message: "Add an end month or tick “I currently work here”", path: ["end"] })
  .refine((v) => v.is_current || !v.end || v.end >= v.start, { message: "End month is before the start month", path: ["end"] });

export async function saveExperience(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const id = str(formData, "id") || null;
    const parsed = schema.safeParse({
      title: str(formData, "title"),
      company: str(formData, "company"),
      company_url: str(formData, "company_url"),
      logo_url: str(formData, "logo_url"),
      employment_type: str(formData, "employment_type") || null,
      location: str(formData, "location"),
      location_type: str(formData, "location_type") || null,
      start: str(formData, "start"),
      end: str(formData, "end") || null,
      is_current: bool(formData, "is_current"),
      description: str(formData, "description"),
      skills: parseList(formData.get("skills")),
      sort_order: str(formData, "sort_order") || "0",
      is_published: bool(formData, "is_published"),
    });
    if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
    const { start, end, ...v } = parsed.data;
    const row = {
      ...v,
      company_url: v.company_url ?? null,
      logo_url: v.logo_url ?? null,
      location: v.location ?? null,
      description: v.description ?? null,
      start_date: `${start}-01`,
      end_date: v.is_current || !end ? null : `${end}-01`,
    };
    const { error } = id ? await supabase.from("experiences").update(row).eq("id", id) : await supabase.from("experiences").insert(row);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: id ? "Experience updated." : "Experience added." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function deleteExperience(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.from("experiences").delete().eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: "Experience deleted." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function setExperiencePublished(id: string, value: boolean): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = await supabase.from("experiences").update({ is_published: value }).eq("id", id);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: value ? "Shown on the site." : "Hidden from the site." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}
