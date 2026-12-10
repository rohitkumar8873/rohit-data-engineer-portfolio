import Link from "next/link";
import { Eye, EyeOff, Pencil, Pin, PinOff, Plus, Star, StarOff, Trash2 } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AdminPageTitle } from "./page-title";
import { ActionButton } from "./action-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { deleteArticle, setArticleStatus, toggleArticleFlag } from "@/app/admin/actions/content";
import { escapeLike, formatDate } from "@/lib/utils";

type Kind = "note" | "post";

export async function ArticleList({
  kind,
  supabase,
  q,
  status,
  category,
  folder,
  userId,
  isSuperAdmin,
  before,
}: {
  kind: Kind;
  supabase: SupabaseClient;
  q?: string;
  status?: string;
  category?: string;
  folder?: string;
  userId: string;
  isSuperAdmin: boolean;
  before?: React.ReactNode;
}) {
  const table = kind === "note" ? "notes" : "blog_posts";
  const flagCol = kind === "note" ? "is_pinned" : "is_featured";
  const base = kind === "note" ? "/admin/notes" : "/admin/blogs";
  const publicBase = kind === "note" ? "/notes" : "/blogs";

  const folderCols = kind === "note" ? ",folder_id,chapter_number,folder:note_folders(id,name)" : "";
  let query = supabase.from(table).select(`id,title,slug,status,${flagCol},reading_time,updated_at,published_at,author_name,category:categories(id,name)${folderCols}`);
  if (!isSuperAdmin) query = query.eq("author_id", userId);
  if (kind === "note" && folder === "none") query = query.is("folder_id", null);
  else if (kind === "note" && folder && /^[0-9a-f-]{36}$/i.test(folder)) query = query.eq("folder_id", folder);
  if (status === "draft" || status === "published") query = query.eq("status", status);
  if (category) query = query.eq("category_id", category);
  if (q?.trim()) {
    const s = escapeLike(q);
    query = query.or(`title.ilike.%${s}%,content.ilike.%${s}%`);
  }
  const ordered = kind === "note" && folder && folder !== "none" ? query.order("chapter_number", { ascending: true, nullsFirst: false }) : query.order(flagCol, { ascending: false }).order("updated_at", { ascending: false });
  const [{ data: rows, error }, { data: cats }, { data: folders }] = await Promise.all([
    ordered.limit(300),
    supabase.from("categories").select("id,name").eq("kind", kind === "note" ? "note" : "blog").order("sort_order"),
    kind === "note" ? supabase.from("note_folders").select("id,name").order("sort_order").order("name") : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);
  type Row = { id: string; title: string; slug: string; status: string; reading_time: number; updated_at: string; published_at: string | null; author_name: string | null; chapter_number?: number | null; folder?: { name: string } | null; category: { name: string } | null } & Record<string, unknown>;
  const items = (rows ?? []) as unknown as Row[];

  return (
    <>
      <AdminPageTitle
        title={kind === "note" ? "Notes" : "Blog posts"}
        description={
          (kind === "note" ? "Organise notes into folders and chapters. Drafts stay private; published notes go live instantly." : "Long-form articles. Drafts stay private.") +
          (isSuperAdmin ? "" : " You see and edit only your own items.")
        }
        actions={
          <Link href={`${base}/new`} className={buttonVariants({ size: "sm" })}>
            <Plus /> New {kind === "note" ? "note" : "post"}
          </Link>
        }
      />
      {before}
      <form className="mb-6 flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search title or content…" className="h-10 min-w-56 flex-1 rounded-lg border border-input bg-background/60 px-3 text-sm" />
        <select name="status" defaultValue={status ?? ""} className="h-10 rounded-lg border border-input bg-background/60 px-3 text-sm">
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
        </select>
        {kind === "note" && (
          <select name="folder" defaultValue={folder ?? ""} aria-label="Folder" className="h-10 rounded-lg border border-input bg-background/60 px-3 text-sm">
            <option value="">All folders</option>
            {(folders ?? []).map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
            <option value="none">Other notes (no folder)</option>
          </select>
        )}
        <select name="category" defaultValue={category ?? ""} className="h-10 rounded-lg border border-input bg-background/60 px-3 text-sm">
          <option value="">All categories</option>
          {(cats ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <button className={buttonVariants({ variant: "outline" })}>Filter</button>
      </form>
      {error && <p className="mb-4 text-sm text-red-500">{error.message}</p>}
      {items.length === 0 ? (
        <EmptyState title="Nothing here yet" description="Create your first one — it takes a minute.">
          <Link href={`${base}/new`} className={buttonVariants()}><Plus /> Create</Link>
        </EmptyState>
      ) : (
        <div className="glass overflow-x-auto rounded-2xl">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr className="border-b border-border">
                <th className="p-4">Title</th>
                <th className="hidden p-4 md:table-cell">{kind === "note" ? "Folder · chapter" : "Category"}</th>
                {isSuperAdmin && <th className="hidden p-4 lg:table-cell">Author</th>}
                <th className="p-4">Status</th>
                <th className="hidden p-4 sm:table-cell">Updated</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((n) => {
                const flagged = Boolean(n[flagCol]);
                return (
                  <tr key={n.id} className="border-b border-border last:border-0 hover:bg-accent/40">
                    <td className="max-w-xs p-4">
                      <Link href={`${base}/${n.id}`} className="font-medium hover:text-violet-500">{n.title}</Link>
                      {flagged && <Badge variant="warning" className="ml-2">{kind === "note" ? "Pinned" : "Featured"}</Badge>}
                    </td>
                    <td className="hidden p-4 text-muted-foreground md:table-cell">
                      {kind === "note" ? (n.folder ? `${n.folder.name}${n.chapter_number != null ? ` · Ch. ${n.chapter_number}` : ""}` : "—") : (n.category?.name ?? "—")}
                    </td>
                    {isSuperAdmin && <td className="hidden p-4 text-muted-foreground lg:table-cell">{n.author_name ?? "—"}</td>}
                    <td className="p-4"><Badge variant={n.status === "published" ? "success" : "secondary"}>{n.status}</Badge></td>
                    <td className="hidden p-4 text-muted-foreground sm:table-cell">{formatDate(n.updated_at)}</td>
                    <td className="p-4">
                      <div className="flex justify-end gap-1">
                        <Link href={`${base}/${n.id}`} className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Edit"><Pencil /></Link>
                        {n.status === "published" && (
                          <Link href={`${publicBase}/${n.slug}`} target="_blank" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="View live"><Eye /></Link>
                        )}
                        <ActionButton variant="ghost" size="icon" aria-label={n.status === "published" ? "Unpublish" : "Publish"} title={n.status === "published" ? "Unpublish" : "Publish"} action={setArticleStatus.bind(null, kind, n.id, n.status === "published" ? "draft" : "published")}>
                          {n.status === "published" ? <EyeOff /> : <Eye className="text-emerald-500" />}
                        </ActionButton>
                        {isSuperAdmin && (
                        <ActionButton variant="ghost" size="icon" aria-label={flagged ? "Unpin/unfeature" : "Pin/feature"} title={kind === "note" ? (flagged ? "Unpin" : "Pin") : flagged ? "Unfeature" : "Feature"} action={toggleArticleFlag.bind(null, kind, n.id, !flagged)}>
                          {kind === "note" ? (flagged ? <PinOff /> : <Pin />) : flagged ? <StarOff /> : <Star />}
                        </ActionButton>
                        )}
                        {isSuperAdmin && (
                        <ActionButton variant="ghost" size="icon" aria-label="Delete" title="Delete" confirm={`Delete “${n.title}” permanently?`} action={deleteArticle.bind(null, kind, n.id)}>
                          <Trash2 className="text-red-500" />
                        </ActionButton>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
