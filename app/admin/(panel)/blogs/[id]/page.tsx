import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ArticleEditor } from "@/components/admin/article-editor";
import { EMPTY_ARTICLE, loadArticle, loadCategories } from "@/lib/admin-data";

export const metadata = { title: "Edit" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const isNew = id === "new";
  if (!isNew && !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [initial, categories] = await Promise.all([isNew ? Promise.resolve(EMPTY_ARTICLE) : loadArticle(supabase, "post", id), loadCategories(supabase, "blog")]);
  if (!initial) notFound();
  return <ArticleEditor key={initial.id ?? "new"} kind="post" initial={initial} categories={categories} />;
}
