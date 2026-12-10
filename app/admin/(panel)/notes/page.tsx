import { requireStaff } from "@/lib/auth";
import { ArticleList } from "@/components/admin/article-list";
import { FolderManager, type AdminFolder } from "@/components/admin/folder-manager";

export const metadata = { title: "Notes" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; category?: string; folder?: string }> }) {
  const { supabase, user, isSuperAdmin } = await requireStaff();
  const sp = await searchParams;
  const [{ data: folders }, { data: counts }] = await Promise.all([
    supabase.from("note_folders").select("id,name,slug,description,sort_order,created_by").order("sort_order").order("name"),
    supabase.from("notes").select("folder_id,status").not("folder_id", "is", null),
  ]);
  const tally = new Map<string, { total: number; published: number }>();
  for (const n of counts ?? []) {
    const t = tally.get(n.folder_id) ?? { total: 0, published: 0 };
    t.total++;
    if (n.status === "published") t.published++;
    tally.set(n.folder_id, t);
  }
  const list: AdminFolder[] = (folders ?? []).map((f) => ({
    ...f,
    total: tally.get(f.id)?.total ?? 0,
    published: tally.get(f.id)?.published ?? 0,
    canEdit: isSuperAdmin || f.created_by === user.id,
  }));
  return (
    <ArticleList
      kind="note"
      supabase={supabase}
      q={sp.q}
      status={sp.status}
      category={sp.category}
      folder={sp.folder}
      userId={user.id}
      isSuperAdmin={isSuperAdmin}
      before={<FolderManager folders={list} canDelete={isSuperAdmin} activeFolder={sp.folder} />}
    />
  );
}
