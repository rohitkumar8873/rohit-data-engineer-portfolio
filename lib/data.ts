import "server-only";
import { createPublicClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { escapeLike } from "@/lib/utils";
import type { BlogPost, Category, Certification, Experience, Note, NoteFolder, Profile, Project, SiteSettings, Skill, Tag } from "@/lib/types";

/**
 * Public data access. Uses the anonymous Supabase client so Row Level
 * Security guarantees only published content is ever returned.
 * Every call is made at request time (no build-time caching), so content
 * edited in the Admin Dashboard appears immediately without a redeploy.
 */

export const DEFAULT_SETTINGS: SiteSettings = {
  id: 1,
  site_title: "Rohit Kumar · Data Engineer",
  site_description:
    "Data Engineer portfolio: Azure Databricks, PySpark, SQL, Delta Lake and modern lakehouse architectures.",
  hero_greeting: "Hi, I'm Rohit Kumar.",
  hero_tagline: "I build scalable data pipelines, modern lakehouse architectures, and data-driven applications.",
  typing_phrases: ["Azure Databricks pipelines", "PySpark transformations", "Delta Lake lakehouses", "Medallion architectures"],
  github_username: "rohitkumar8873",
  show_github_stats: true,
  auto_publish_synced_repos: false,
  footer_text: "Built with Next.js, Supabase and Vercel — on free tiers.",
  updated_at: new Date(0).toISOString(),
};

export const DEFAULT_PROFILE: Profile = {
  id: "",
  email: "rohitkumarpiro2108@gmail.com",
  role: "admin",
  full_name: "Rohit Kumar",
  headline: "Data Engineer | Azure Databricks | PySpark | SQL | Big Data | Cloud Engineering",
  intro: "I build scalable data pipelines, modern lakehouse architectures, and data-driven applications.",
  about: null,
  education: "B.Tech – Electronics & Instrumentation Engineering",
  university: "NIT Nagaland",
  company: "Tata Consultancy Services (TCS)",
  work_experience: null,
  career_journey: null,
  goals: null,
  interests: [
    "Azure Databricks",
    "PySpark",
    "Apache Spark",
    "SQL",
    "Delta Lake",
    "Medallion Architecture",
    "Apache Kafka",
    "Data Engineering",
    "Big Data",
    "Cloud Engineering",
    "ETL / ELT",
    "Data Pipeline Development",
  ],
  location: null,
  avatar_url: null,
  resume_url: null,
  github_url: "https://github.com/rohitkumar8873",
  linkedin_url: "https://www.linkedin.com/in/rohit-kumar-663684250/",
  twitter_url: null,
  website_url: null,
  public_email: "rohitkumarpiro2108@gmail.com",
  created_at: new Date(0).toISOString(),
  updated_at: new Date(0).toISOString(),
};

const CATEGORY = "category:categories(id,name,slug,color)";

function db() {
  if (!isSupabaseConfigured) throw new Error("Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and the publishable key.");
  return createPublicClient();
}

/** Wraps a query so the public site degrades gracefully (e.g. paused free project). */
async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<{ data: T; error: string | null }> {
  try {
    return { data: await fn(), error: null };
  } catch (e) {
    console.error("[data]", e);
    return {
      data: fallback,
      error:
        "Content is temporarily unavailable. If this persists, the free Supabase project may be paused after inactivity — restore it from the Supabase dashboard.",
    };
  }
}

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function getSettings() {
  return safe(async () => {
    const res = await db().from("site_settings").select("*").eq("id", 1).maybeSingle();
    return (unwrap(res) as SiteSettings | null) ?? DEFAULT_SETTINGS;
  }, DEFAULT_SETTINGS);
}

export async function getProfile() {
  return safe(async () => {
    const res = await db().from("profiles").select("*").eq("role", "admin").order("created_at").limit(1).maybeSingle();
    const p = unwrap(res) as Profile | null;
    return p ? { ...DEFAULT_PROFILE, ...stripNulls(p) } : DEFAULT_PROFILE;
  }, DEFAULT_PROFILE);
}

function stripNulls<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== "")) as Partial<T>;
}

export async function getSkills() {
  return safe(async () => unwrap(await db().from("skills").select("*").order("group_name").order("sort_order")) as Skill[], []);
}

export async function getCategories(kind: Category["kind"]) {
  return safe(
    async () => unwrap(await db().from("categories").select("*").eq("kind", kind).order("sort_order").order("name")) as Category[],
    [],
  );
}

export async function getCertifications() {
  return safe(
    async () =>
      unwrap(
        await db().from("certifications").select("*").eq("is_published", true).order("sort_order").order("issue_date", { ascending: false }),
      ) as Certification[],
    [],
  );
}

export async function getExperiences() {
  return safe(
    async () =>
      unwrap(
        await db().from("experiences").select("*").eq("is_published", true).order("is_current", { ascending: false }).order("start_date", { ascending: false }).order("sort_order"),
      ) as Experience[],
    [],
  );
}

// ---------------- Projects ----------------
export async function getProjects(opts: { category?: string; q?: string; featured?: boolean; limit?: number } = {}) {
  return safe(async () => {
    let query = db()
      .from("projects")
      .select(`id,slug,title,description,tech_stack,cover_image,github_url,demo_url,is_featured,source,language,stars,forks,github_pushed_at,github_updated_at,updated_at,topics,${CATEGORY}`)
      .eq("is_published", true);
    if (opts.featured) query = query.eq("is_featured", true);
    if (opts.category) {
      const cat = await db().from("categories").select("id").eq("kind", "project").eq("slug", opts.category).maybeSingle();
      if (!cat.data) return [];
      query = query.eq("category_id", cat.data.id);
    }
    if (opts.q) {
      const q = escapeLike(opts.q);
      if (q) query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%,language.ilike.%${q}%`);
    }
    query = query
      .order("is_featured", { ascending: false })
      .order("sort_order")
      .order("github_pushed_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (opts.limit) query = query.limit(opts.limit);
    return unwrap(await query) as unknown as Project[];
  }, [] as Project[]);
}

export async function getProject(slug: string) {
  return safe(async () => {
    const res = await db().from("projects").select(`*,${CATEGORY}`).eq("slug", slug).eq("is_published", true).maybeSingle();
    return unwrap(res) as unknown as Project | null;
  }, null);
}

// ---------------- Notes ----------------
const NOTE_LIST = `id,slug,title,summary,content,cover_image,status,is_pinned,reading_time,published_at,updated_at,created_at,category_id,folder_id,chapter_number,author_name,folder:note_folders(id,name,slug),${CATEGORY},note_tags(tag:tags(id,name,slug))`;

type WithNoteTags = { note_tags?: { tag: Tag | null }[] };
function mapNoteTags<T extends WithNoteTags>(row: T) {
  const { note_tags, ...rest } = row;
  return { ...rest, tags: (note_tags ?? []).map((t) => t.tag).filter(Boolean) as Tag[] };
}

export async function getNotes(opts: { category?: string; tag?: string; q?: string; limit?: number; unfiled?: boolean } = {}) {
  return safe(async () => {
    const client = db();
    let query = client.from("notes").select(NOTE_LIST).eq("status", "published");
    if (opts.unfiled) query = query.is("folder_id", null);
    if (opts.category) {
      const cat = await client.from("categories").select("id").eq("kind", "note").eq("slug", opts.category).maybeSingle();
      if (!cat.data) return [];
      query = query.eq("category_id", cat.data.id);
    }
    if (opts.tag) {
      const tag = await client.from("tags").select("id,note_tags(note_id)").eq("slug", opts.tag).maybeSingle();
      const ids = ((tag.data?.note_tags as { note_id: string }[] | undefined) ?? []).map((n) => n.note_id);
      if (!ids.length) return [];
      query = query.in("id", ids);
    }
    if (opts.q?.trim()) query = query.textSearch("search", opts.q.trim(), { type: "websearch", config: "english" });
    query = query.order("is_pinned", { ascending: false }).order("published_at", { ascending: false });
    if (opts.limit) query = query.limit(opts.limit);
    const rows = unwrap(await query) as unknown as (Note & WithNoteTags)[];
    return rows.map(mapNoteTags) as Note[];
  }, [] as Note[]);
}

export async function getNote(slug: string) {
  return safe(async () => {
    const res = await db().from("notes").select(NOTE_LIST).eq("slug", slug).eq("status", "published").maybeSingle();
    const row = unwrap(res) as unknown as (Note & WithNoteTags) | null;
    return row ? (mapNoteTags(row) as Note) : null;
  }, null);
}

/** Related notes: same category or shared tags (real data only). */
export async function getRelatedNotes(note: Note, limit = 4) {
  return safe(async () => {
    const client = db();
    const tagIds = (note.tags ?? []).map((t) => t.id);
    const ids = new Set<string>();
    if (tagIds.length) {
      const r = await client.from("note_tags").select("note_id").in("tag_id", tagIds).neq("note_id", note.id).limit(20);
      (r.data ?? []).forEach((x) => ids.add(x.note_id));
    }
    let query = client.from("notes").select("id,slug,title,summary,reading_time,published_at," + CATEGORY).eq("status", "published").neq("id", note.id);
    if (ids.size && note.category_id) query = query.or(`id.in.(${[...ids].join(",")}),category_id.eq.${note.category_id}`);
    else if (ids.size) query = query.in("id", [...ids]);
    else if (note.category_id) query = query.eq("category_id", note.category_id);
    else return [];
    const rows = unwrap(await query.order("published_at", { ascending: false }).limit(limit));
    return rows as unknown as Note[];
  }, [] as Note[]);
}

// ---------------- Note folders ----------------
export type FolderSummary = NoteFolder & { chapters: number; reading_time: number; updated_at: string | null };

/** Folders that have at least one published chapter. */
export async function getFolders() {
  return safe(async () => {
    const client = db();
    const [folders, notes] = await Promise.all([
      client.from("note_folders").select("id,name,slug,description,sort_order").order("sort_order").order("name"),
      client.from("notes").select("folder_id,reading_time,updated_at").eq("status", "published").not("folder_id", "is", null),
    ]);
    const stats = new Map<string, { chapters: number; reading_time: number; updated_at: string | null }>();
    for (const n of (unwrap(notes) ?? []) as { folder_id: string; reading_time: number; updated_at: string }[]) {
      const s = stats.get(n.folder_id) ?? { chapters: 0, reading_time: 0, updated_at: null };
      s.chapters++;
      s.reading_time += n.reading_time ?? 0;
      if (!s.updated_at || n.updated_at > s.updated_at) s.updated_at = n.updated_at;
      stats.set(n.folder_id, s);
    }
    return ((unwrap(folders) ?? []) as NoteFolder[])
      .filter((f) => stats.has(f.id))
      .map((f) => ({ ...f, ...stats.get(f.id)! })) as FolderSummary[];
  }, [] as FolderSummary[]);
}

export type Chapter = Pick<Note, "id" | "slug" | "title" | "summary" | "reading_time" | "chapter_number" | "published_at">;

/** A folder and its published chapters, in chapter order. */
export async function getFolder(slug: string) {
  return safe(async () => {
    const client = db();
    const folder = unwrap(await client.from("note_folders").select("id,name,slug,description,sort_order").eq("slug", slug).maybeSingle()) as NoteFolder | null;
    if (!folder) return null;
    const chapters = await getChapters(folder.id);
    return { folder, chapters };
  }, null);
}

export async function getChapters(folderId: string) {
  const rows = unwrap(
    await db()
      .from("notes")
      .select("id,slug,title,summary,reading_time,chapter_number,published_at")
      .eq("status", "published")
      .eq("folder_id", folderId)
      .order("chapter_number", { ascending: true, nullsFirst: false })
      .order("published_at", { ascending: true }),
  );
  return (rows ?? []) as Chapter[];
}

export async function getNoteTags() {
  return safe(async () => {
    const rows = unwrap(await db().from("tags").select("id,name,slug,note_tags!inner(note_id)").order("name")) as unknown as (Tag & {
      note_tags: unknown[];
    })[];
    return rows.map(({ id, name, slug, note_tags }) => ({ id, name, slug, count: note_tags.length }));
  }, [] as (Tag & { count: number })[]);
}

// ---------------- Blogs ----------------
const POST_LIST = `id,slug,title,excerpt,content,cover_image,status,is_featured,reading_time,published_at,updated_at,created_at,category_id,author_name,${CATEGORY},blog_post_tags(tag:tags(id,name,slug))`;
type WithPostTags = { blog_post_tags?: { tag: Tag | null }[] };
function mapPostTags<T extends WithPostTags>(row: T) {
  const { blog_post_tags, ...rest } = row;
  return { ...rest, tags: (blog_post_tags ?? []).map((t) => t.tag).filter(Boolean) as Tag[] };
}

export async function getPosts(opts: { category?: string; tag?: string; q?: string; featured?: boolean; limit?: number } = {}) {
  return safe(async () => {
    const client = db();
    let query = client.from("blog_posts").select(POST_LIST).eq("status", "published");
    if (opts.featured) query = query.eq("is_featured", true);
    if (opts.category) {
      const cat = await client.from("categories").select("id").eq("kind", "blog").eq("slug", opts.category).maybeSingle();
      if (!cat.data) return [];
      query = query.eq("category_id", cat.data.id);
    }
    if (opts.tag) {
      const tag = await client.from("tags").select("id,blog_post_tags(post_id)").eq("slug", opts.tag).maybeSingle();
      const ids = ((tag.data?.blog_post_tags as { post_id: string }[] | undefined) ?? []).map((n) => n.post_id);
      if (!ids.length) return [];
      query = query.in("id", ids);
    }
    if (opts.q?.trim()) query = query.textSearch("search", opts.q.trim(), { type: "websearch", config: "english" });
    query = query.order("is_featured", { ascending: false }).order("published_at", { ascending: false });
    if (opts.limit) query = query.limit(opts.limit);
    const rows = unwrap(await query) as unknown as (BlogPost & WithPostTags)[];
    return rows.map(mapPostTags) as BlogPost[];
  }, [] as BlogPost[]);
}

export async function getPost(slug: string) {
  return safe(async () => {
    const res = await db().from("blog_posts").select(POST_LIST).eq("slug", slug).eq("status", "published").maybeSingle();
    const row = unwrap(res) as unknown as (BlogPost & WithPostTags) | null;
    return row ? (mapPostTags(row) as BlogPost) : null;
  }, null);
}

export async function getRelatedPosts(post: BlogPost, limit = 3) {
  return safe(async () => {
    let query = db().from("blog_posts").select("id,slug,title,excerpt,reading_time,published_at,cover_image," + CATEGORY).eq("status", "published").neq("id", post.id);
    if (post.category_id) query = query.eq("category_id", post.category_id);
    return unwrap(await query.order("published_at", { ascending: false }).limit(limit)) as unknown as BlogPost[];
  }, [] as BlogPost[]);
}

export async function getCounts() {
  return safe(
    async () => {
      const client = db();
      const [p, n, b] = await Promise.all([
        client.from("projects").select("id", { count: "exact", head: true }).eq("is_published", true),
        client.from("notes").select("id", { count: "exact", head: true }).eq("status", "published"),
        client.from("blog_posts").select("id", { count: "exact", head: true }).eq("status", "published"),
      ]);
      return { projects: p.count ?? 0, notes: n.count ?? 0, posts: b.count ?? 0 };
    },
    { projects: 0, notes: 0, posts: 0 },
  );
}
