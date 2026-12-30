import type { Metadata } from "next";
import { Newspaper } from "lucide-react";
import { getCategories, getPosts } from "@/lib/data";
import { Batch } from "@/components/ui/batch";
import { PageHeader } from "@/components/layout/page-header";
import { FilterBar } from "@/components/layout/filter-bar";
import { PostCard } from "@/components/blogs/post-card";
import { EmptyState, ErrorBanner } from "@/components/ui/misc";
import { RealtimeRefresh } from "@/components/layout/realtime-refresh";

export const metadata: Metadata = { title: "Blog", description: "Articles on data engineering, Databricks and building data platforms." };

export default async function BlogsPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string; tag?: string }> }) {
  const { category, q, tag } = await searchParams;
  const [posts, categories] = await Promise.all([getPosts({ category, q: q?.slice(0, 100), tag }), getCategories("blog")]);
  const filtering = Boolean(category || q || tag);
  const featured = !filtering ? posts.data.find((p) => p.is_featured) : undefined;
  const rest = posts.data.filter((p) => p.id !== featured?.id);

  return (
    <>
      <RealtimeRefresh tables={["blog_posts"]} />
      <PageHeader eyebrow="// blog" title="Blog" description="Longer-form writing on data engineering, lakehouses and lessons from the field." />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <FilterBar basePath="/blogs" categories={categories.data} activeCategory={category} q={q} placeholder="Search articles…" extra={{ tag }} />
        <ErrorBanner message={posts.error} className="mb-6" />
        {posts.data.length === 0 ? (
          <EmptyState icon={<Newspaper className="h-6 w-6" />} title="No posts found" description={filtering ? "Try a different search or category." : "Published blog posts will appear here."} />
        ) : (
          <>
            {featured && (
              <div className="mb-8">
                <PostCard post={featured} large />
              </div>
            )}
            <Batch className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </Batch>
          </>
        )}
      </div>
    </>
  );
}
