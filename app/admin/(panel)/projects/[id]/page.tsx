import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { loadCategories } from "@/lib/admin-data";
import { ProjectForm } from "@/components/admin/project-form";
import { AdminPageTitle } from "@/components/admin/page-title";
import type { Project } from "@/lib/types";

export const metadata = { title: "Edit project" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user, isSuperAdmin } = await requireStaff();
  const isNew = id === "new";
  if (!isNew && !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [projectRes, categories] = await Promise.all([
    isNew ? Promise.resolve({ data: { tech_stack: [], screenshots: [], is_published: false, is_featured: false, sort_order: 0 } as Partial<Project> }) : supabase.from("projects").select("*").eq("id", id).maybeSingle(),
    loadCategories(supabase, "project"),
  ]);
  if (!projectRes.data) notFound();
  const project = projectRes.data as Partial<Project> & { author_id?: string | null };
  if (!isNew && !isSuperAdmin && project.author_id !== user.id) notFound();
  return (
    <>
      <AdminPageTitle title={isNew ? "Add project" : `Edit: ${project.title}`} description={isNew ? isSuperAdmin ? "Create a project manually. For GitHub repositories, use GitHub Projects → Import." : "Create a project. You can edit and publish your own projects." : "Edit everything — the public page updates as soon as you save."} />
      <ProjectForm key={project.id ?? "new"} project={project} categories={categories} isSuperAdmin={isSuperAdmin} />
    </>
  );
}
