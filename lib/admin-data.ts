import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ArticleInitial } from "@/components/admin/article-editor";
import type { Category } from "@/lib/types";

export async function loadArticle(supabase: SupabaseClient, kind: "note" | "post", id: string): Promise<ArticleInitial | null> {
  if (kind === "note") {
    const { data } = await supabase.from("notes").select("*,note_tags(tag:tags(name))").eq("id", id).maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      title: data.title,
      slug: data.slug,
      summary: data.summary,
      content: data.content,
      cover_image: data.cover_image,
      category_id: data.category_id,
      status: data.status,
      flag: data.is_pinned,
      tags: (data.note_tags ?? []).map((t: { tag: { name: string } | null }) => t.tag?.name).filter(Boolean),
      published_at: data.published_at,
      updated_at: data.updated_at,
    };
  }
  const { data } = await supabase.from("blog_posts").select("*,blog_post_tags(tag:tags(name))").eq("id", id).maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    title: data.title,
    slug: data.slug,
    summary: data.excerpt,
    content: data.content,
    cover_image: data.cover_image,
    category_id: data.category_id,
    status: data.status,
    flag: data.is_featured,
    tags: (data.blog_post_tags ?? []).map((t: { tag: { name: string } | null }) => t.tag?.name).filter(Boolean),
    published_at: data.published_at,
    updated_at: data.updated_at,
  };
}

export async function loadCategories(supabase: SupabaseClient, kind: Category["kind"]) {
  const { data } = await supabase.from("categories").select("*").eq("kind", kind).order("sort_order").order("name");
  return (data ?? []) as Category[];
}

export const EMPTY_ARTICLE: ArticleInitial = { title: "", slug: "", summary: null, content: "", cover_image: null, category_id: null, status: "draft", flag: false, tags: [] };
