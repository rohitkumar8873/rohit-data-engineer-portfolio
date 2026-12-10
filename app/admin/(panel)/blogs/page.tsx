import { requireStaff } from "@/lib/auth";
import { ArticleList } from "@/components/admin/article-list";

export const metadata = { title: "Blogs" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; category?: string }> }) {
  const { supabase, user, isSuperAdmin } = await requireStaff();
  const sp = await searchParams;
  return <ArticleList kind="post" supabase={supabase} q={sp.q} status={sp.status} category={sp.category} userId={user.id} isSuperAdmin={isSuperAdmin} />;
}
