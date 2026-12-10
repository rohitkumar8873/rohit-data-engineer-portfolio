import Link from "next/link";
import { Eye, EyeOff, Pencil, Plus, Star, StarOff, Trash2, ExternalLink } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { AdminPageTitle } from "@/components/admin/page-title";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { deleteProject, setProjectFlag } from "@/app/admin/actions/projects";
import { formatDate } from "@/lib/utils";
import { GithubIcon } from "@/components/layout/icons";

export const metadata = { title: "Projects" };

export default async function AdminProjectsPage() {
  const { supabase, user, isSuperAdmin } = await requireStaff();
  let q = supabase
    .from("projects")
    .select("id,title,slug,is_published,is_featured,source,stars,github_url,updated_at,author_name,category:categories(name)");
  if (!isSuperAdmin) q = q.eq("author_id", user.id);
  const { data, error } = await q
    .order("is_featured", { ascending: false })
    .order("sort_order")
    .order("updated_at", { ascending: false });
  const rows = (data ?? []) as unknown as { id: string; title: string; slug: string; is_published: boolean; is_featured: boolean; source: string; stars: number; github_url: string | null; updated_at: string; author_name: string | null; category: { name: string } | null }[];

  return (
    <>
      <AdminPageTitle
        title="Projects"
        description={isSuperAdmin ? "Add projects manually or import them from GitHub. Unpublished projects are private." : "Your projects. Unpublished projects are private."}
        actions={
          <>
            {isSuperAdmin && <Link href="/admin/github" className={buttonVariants({ size: "sm", variant: "outline" })}><GithubIcon /> Import from GitHub</Link>}
            <Link href="/admin/projects/new" className={buttonVariants({ size: "sm" })}><Plus /> Add project</Link>
          </>
        }
      />
      {error && <p className="mb-4 text-sm text-red-500">{error.message}</p>}
      {rows.length === 0 ? (
        <EmptyState title="No projects yet" description={isSuperAdmin ? "Import your repositories from GitHub or add a project manually." : "Add your first project."}>
          {isSuperAdmin ? <Link href="/admin/github" className={buttonVariants()}><GithubIcon /> Go to GitHub Projects</Link> : <Link href="/admin/projects/new" className={buttonVariants()}><Plus /> Add project</Link>}
        </EmptyState>
      ) : (
        <div className="glass overflow-x-auto rounded-2xl">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr className="border-b border-border">
                <th className="p-4">Project</th>
                <th className="hidden p-4 md:table-cell">Category</th>
                <th className="p-4">Status</th>
                <th className="hidden p-4 sm:table-cell">Updated</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-b border-border last:border-0 hover:bg-accent/40">
                  <td className="p-4">
                    <Link href={`/admin/projects/${p.id}`} className="font-medium hover:text-violet-500">{p.title}</Link>
                    <div className="mt-1 flex gap-1.5">
                      {p.source === "github" && <Badge variant="outline"><GithubIcon className="h-3 w-3" /> synced</Badge>}
                      {p.is_featured && <Badge variant="warning">Featured</Badge>}
                      {isSuperAdmin && p.author_name && <span className="text-xs text-muted-foreground">by {p.author_name}</span>}
                    </div>
                  </td>
                  <td className="hidden p-4 text-muted-foreground md:table-cell">{p.category?.name ?? "—"}</td>
                  <td className="p-4"><Badge variant={p.is_published ? "success" : "secondary"}>{p.is_published ? "published" : "unpublished"}</Badge></td>
                  <td className="hidden p-4 text-muted-foreground sm:table-cell">{formatDate(p.updated_at)}</td>
                  <td className="p-4">
                    <div className="flex justify-end gap-1">
                      <Link href={`/admin/projects/${p.id}`} className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Edit"><Pencil /></Link>
                      {p.is_published && <Link href={`/projects/${p.slug}`} target="_blank" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="View live"><ExternalLink /></Link>}
                      <ActionButton variant="ghost" size="icon" title={p.is_published ? "Unpublish" : "Publish"} aria-label={p.is_published ? "Unpublish" : "Publish"} action={setProjectFlag.bind(null, p.id, "is_published", !p.is_published)} successMessage={p.is_published ? "Unpublished" : "Published — live now"}>
                        {p.is_published ? <EyeOff /> : <Eye className="text-emerald-500" />}
                      </ActionButton>
                      {isSuperAdmin && (
                      <ActionButton variant="ghost" size="icon" title={p.is_featured ? "Unfeature" : "Feature"} aria-label={p.is_featured ? "Unfeature" : "Feature"} action={setProjectFlag.bind(null, p.id, "is_featured", !p.is_featured)}>
                        {p.is_featured ? <StarOff /> : <Star />}
                      </ActionButton>
                      )}
                      {isSuperAdmin && (
                      <ActionButton variant="ghost" size="icon" title="Delete" aria-label="Delete" confirm={`Delete “${p.title}” from the portfolio? The GitHub repository is not affected.`} action={deleteProject.bind(null, p.id)}>
                        <Trash2 className="text-red-500" />
                      </ActionButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
