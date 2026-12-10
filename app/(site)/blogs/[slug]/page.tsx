import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPost, getRelatedPosts } from "@/lib/data";
import { ArticleLayout } from "@/components/notes/note-article";
import { ShareButtons } from "@/components/layout/share-buttons";
import { SuggestionBox } from "@/components/layout/suggestion-box";
import { PostCard } from "@/components/blogs/post-card";
import { ErrorBanner } from "@/components/ui/misc";
import { SITE_URL } from "@/lib/env";
import { excerpt } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

// Rendered on first visit, then cached (ISR) until an admin edit revalidates it.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await getPost(slug);
  if (!data) return { title: "Post not found" };
  const description = data.excerpt ?? excerpt(data.content, 160);
  return {
    title: data.title,
    description,
    openGraph: { title: data.title, description, type: "article", images: data.cover_image ? [data.cover_image] : undefined },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const { data: post, error } = await getPost(slug);
  if (error) return <div className="mx-auto max-w-4xl px-4 py-20"><ErrorBanner message={error} /></div>;
  if (!post) notFound();
  const { data: related } = await getRelatedPosts(post);

  return (
    <ArticleLayout
      data={{ ...post, summary: post.excerpt }}
      backHref="/blogs"
      backLabel="All posts"
      tagBase="/blogs"
      footer={
        <>
          <div className="mt-12 border-t border-border pt-6">
            <ShareButtons url={`${SITE_URL}/blogs/${post.slug}`} title={post.title} />
          </div>
          <SuggestionBox type="blog" id={post.id} />
          {related.length > 0 && (
            <section className="mt-12">
              <h2 className="mb-5 text-2xl font-bold tracking-tight">Related articles</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                {related.map((r) => (
                  <PostCard key={r.id} post={r} />
                ))}
              </div>
            </section>
          )}
        </>
      }
    />
  );
}
