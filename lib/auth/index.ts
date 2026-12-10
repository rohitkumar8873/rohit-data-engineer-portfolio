import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type StaffRole = "admin" | "editor";

/**
 * Returns the signed-in staff member (super admin or editor) or null.
 * Verifies the JWT with Supabase and reads the role from the database.
 */
export async function getStaff() {
  const supabase = await createClient();
  const { data: userData, error } = await supabase.auth.getUser();
  if (error || !userData.user) return null;
  const { data: role } = await supabase.rpc("my_role");
  if (role !== "admin" && role !== "editor") return null;
  return { user: userData.user, supabase, role: role as StaffRole, isSuperAdmin: role === "admin" };
}

/** Super admin only (the portfolio owner). */
export async function getAdmin() {
  const s = await getStaff();
  return s?.isSuperAdmin ? s : null;
}

/** Pages only the super admin may open. Editors are sent to their dashboard. */
export async function requireAdmin() {
  const s = await getStaff();
  if (!s) redirect("/admin/login?error=unauthorized");
  if (!s.isSuperAdmin) redirect("/admin/dashboard?denied=1");
  return s;
}

/** Pages any staff member may open (dashboard, notes, blogs, projects). */
export async function requireStaff() {
  const s = await getStaff();
  if (!s) redirect("/admin/login?error=unauthorized");
  return s;
}

/** Server Actions: super admin only. */
export async function assertAdmin() {
  const s = await getAdmin();
  if (!s) throw new Error("Only the super admin can do this.");
  return s;
}

/** Server Actions: super admin or editor. RLS limits editors to their own rows. */
export async function assertStaff() {
  const s = await getStaff();
  if (!s) throw new Error("Unauthorized");
  return s;
}
