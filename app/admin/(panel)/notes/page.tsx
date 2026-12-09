import { requireAdmin } from "@/lib/auth";
import { ArticleList } from "@/components/admin/article-list";

export const metadata = { title: "Notes" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; category?: string }> }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  return <ArticleList kind="note" supabase={supabase} q={sp.q} status={sp.status} category={sp.category} />;
}
