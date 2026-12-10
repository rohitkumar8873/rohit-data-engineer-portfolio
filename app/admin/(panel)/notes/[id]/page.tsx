import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { ArticleEditor } from "@/components/admin/article-editor";
import { EMPTY_ARTICLE, loadArticle, loadCategories, loadFolderOptions } from "@/lib/admin-data";

export const metadata = { title: "Edit" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ folder?: string }> }) {
  const { id } = await params;
  const { folder } = await searchParams;
  const { supabase, user, isSuperAdmin } = await requireStaff();
  const isNew = id === "new";
  if (!isNew && !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [loaded, categories, folders] = await Promise.all([
    isNew ? Promise.resolve(EMPTY_ARTICLE) : loadArticle(supabase, "note", id),
    loadCategories(supabase, "note"),
    loadFolderOptions(supabase),
  ]);
  if (!loaded) notFound();
  // Editors may only open their own notes.
  if (!isNew && !isSuperAdmin && loaded.author_id !== user.id) notFound();
  let initial = loaded;
  if (isNew && folder) {
    const f = folders.find((x) => x.id === folder);
    if (f) initial = { ...loaded, folder_id: f.id, chapter_number: f.nextChapter };
  }
  return <ArticleEditor key={initial.id ?? "new"} kind="note" initial={initial} categories={categories} folders={folders} canFlag={isSuperAdmin} canDelete={isSuperAdmin} />;
}
