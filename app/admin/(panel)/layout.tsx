import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { AdminSidebar } from "@/components/admin/sidebar";
import { Toaster } from "@/components/admin/toast";
import { MarkAdminBrowser } from "@/components/admin/mark-admin-browser";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, supabase, isSuperAdmin } = await requireStaff();
  const [{ count }, { count: suggestions }] = await Promise.all([
    supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false),
    supabase.from("suggestions").select("id", { count: "exact", head: true }).eq("is_read", false),
  ]);
  return (
    <div className="min-h-screen lg:flex">
      <AdminSidebar email={user.email ?? ""} unread={count ?? 0} unreadSuggestions={suggestions ?? 0} isSuperAdmin={isSuperAdmin} />
      <div className="min-w-0 flex-1">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">{children}</div>
      </div>
      <Toaster />
      <MarkAdminBrowser />
    </div>
  );
}
