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
      folder_id: data.folder_id ?? null,
      chapter_number: data.chapter_number ?? null,
      author_id: data.author_id ?? null,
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
    author_id: data.author_id ?? null,
  };
}

export async function loadCategories(supabase: SupabaseClient, kind: Category["kind"]) {
  const { data } = await supabase.from("categories").select("*").eq("kind", kind).order("sort_order").order("name");
  return (data ?? []) as Category[];
}

export const EMPTY_ARTICLE: ArticleInitial = { title: "", slug: "", summary: null, content: "", cover_image: null, category_id: null, status: "draft", flag: false, tags: [] };

/** Folders with the next free chapter number, for the note editor. */
export async function loadFolderOptions(supabase: SupabaseClient) {
  const [{ data: folders }, { data: notes }] = await Promise.all([
    supabase.from("note_folders").select("id,name").order("sort_order").order("name"),
    supabase.from("notes").select("folder_id,chapter_number").not("folder_id", "is", null),
  ]);
  const max = new Map<string, number>();
  for (const n of notes ?? []) max.set(n.folder_id, Math.max(max.get(n.folder_id) ?? 0, n.chapter_number ?? 0));
  return (folders ?? []).map((f) => ({ id: f.id as string, name: f.name as string, nextChapter: (max.get(f.id) ?? 0) + 1 }));
}
