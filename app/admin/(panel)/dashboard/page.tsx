import Link from "next/link";
import { Award, BarChart3, Users, Lightbulb, FileCheck2, FilePen, FolderKanban, Inbox, Newspaper, NotebookPen, Plus, Tags } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { AdminPageTitle } from "@/components/admin/page-title";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { timeAgo } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

type Activity = { kind: string; title: string; href: string; at: string; detail: string };

async function EditorDashboard({ supabase, userId, denied }: { supabase: Awaited<ReturnType<typeof requireStaff>>["supabase"]; userId: string; denied: boolean }) {
  const c = (q: PromiseLike<{ count: number | null }>) => q.then((r) => r.count ?? 0);
  const head = { count: "exact" as const, head: true };
  const [notes, publishedNotes, posts, projects, recent] = await Promise.all([
    c(supabase.from("notes").select("id", head).eq("author_id", userId)),
    c(supabase.from("notes").select("id", head).eq("author_id", userId).eq("status", "published")),
    c(supabase.from("blog_posts").select("id", head).eq("author_id", userId)),
    c(supabase.from("projects").select("id", head).eq("author_id", userId)),
    supabase.from("notes").select("id,title,status,updated_at").eq("author_id", userId).order("updated_at", { ascending: false }).limit(8),
  ]);
  const stats = [
    { label: "My notes", value: notes, sub: `${publishedNotes} published`, icon: NotebookPen, href: "/admin/notes" },
    { label: "My blog posts", value: posts, sub: "articles", icon: Newspaper, href: "/admin/blogs" },
    { label: "My projects", value: projects, sub: "projects", icon: FolderKanban, href: "/admin/projects" },
  ];
  return (
    <>
      <AdminPageTitle
        title="Dashboard"
        description="You can create, edit and publish your own notes, blog posts and projects."
        actions={
          <>
            <Link href="/admin/notes/new" className={buttonVariants({ size: "sm" })}><Plus /> New note</Link>
            <Link href="/admin/blogs/new" className={buttonVariants({ size: "sm", variant: "outline" })}><Plus /> New post</Link>
            <Link href="/admin/projects/new" className={buttonVariants({ size: "sm", variant: "outline" })}><Plus /> New project</Link>
          </>
        }
      />
      {denied && <p className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">That page is only available to the super admin.</p>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="glass card-hover rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{s.label}</span>
              <s.icon className="h-4 w-4 text-violet-500" />
            </div>
            <p className="text-3xl font-bold tabular-nums">{s.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{s.sub}</p>
          </Link>
        ))}
      </div>
      <section className="glass mt-8 rounded-2xl p-6">
        <h2 className="mb-4 font-semibold">My recent notes</h2>
        {(recent.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing yet. Create your first note to get started.</p>
        ) : (
          <ul className="divide-y divide-border">
            {(recent.data ?? []).map((n) => (
              <li key={n.id}>
                <Link href={`/admin/notes/${n.id}`} className="flex items-center gap-3 py-3 hover:opacity-80">
                  <Badge variant={n.status === "published" ? "success" : "secondary"} className="w-20 justify-center">{n.status}</Badge>
                  <span className="min-w-0 flex-1 truncate text-sm">{n.title}</span>
                  <span className="w-24 text-right text-xs text-muted-foreground">{timeAgo(n.updated_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { supabase, user, isSuperAdmin } = await requireStaff();
  const { denied } = await searchParams;
  if (!isSuperAdmin) return <EditorDashboard supabase={supabase} userId={user.id} denied={denied === "1"} />;
  const c = (q: PromiseLike<{ count: number | null }>) => q.then((r) => r.count ?? 0);
  const head = { count: "exact" as const, head: true };

  const [projects, publishedProjects, notes, published, drafts, posts, categories, certs, unread, recentNotes, recentPosts, recentProjects, recentMsgs, summary, unreadSuggestions] = await Promise.all([
    c(supabase.from("projects").select("id", head)),
    c(supabase.from("projects").select("id", head).eq("is_published", true)),
    c(supabase.from("notes").select("id", head)),
    c(supabase.from("notes").select("id", head).eq("status", "published")),
    c(supabase.from("notes").select("id", head).eq("status", "draft")),
    c(supabase.from("blog_posts").select("id", head)),
    c(supabase.from("categories").select("id", head)),
    c(supabase.from("certifications").select("id", head)),
    c(supabase.from("contact_messages").select("id", head).eq("is_read", false)),
    supabase.from("notes").select("id,title,status,updated_at,created_at").order("updated_at", { ascending: false }).limit(6),
    supabase.from("blog_posts").select("id,title,status,updated_at,created_at").order("updated_at", { ascending: false }).limit(6),
    supabase.from("projects").select("id,title,is_published,updated_at,created_at").order("updated_at", { ascending: false }).limit(6),
    supabase.from("contact_messages").select("id,name,subject,created_at").order("created_at", { ascending: false }).limit(4),
    supabase.rpc("analytics_summary", { p_days: 30 }),
    c(supabase.from("suggestions").select("id", head).eq("is_read", false)),
  ]);
  const a = (summary.data ?? {}) as { visitors_total?: number; visitors_today?: number; views_today?: number; views_total?: number };

  const verb = (created: string, updated: string) => (Math.abs(+new Date(updated) - +new Date(created)) < 2000 ? "created" : "updated");
  const activity: Activity[] = [
    ...(recentNotes.data ?? []).map((n) => ({ kind: "Note", title: n.title, href: `/admin/notes/${n.id}`, at: n.updated_at, detail: `${verb(n.created_at, n.updated_at)} · ${n.status}` })),
    ...(recentPosts.data ?? []).map((n) => ({ kind: "Blog", title: n.title, href: `/admin/blogs/${n.id}`, at: n.updated_at, detail: `${verb(n.created_at, n.updated_at)} · ${n.status}` })),
    ...(recentProjects.data ?? []).map((n) => ({ kind: "Project", title: n.title, href: `/admin/projects/${n.id}`, at: n.updated_at, detail: `${verb(n.created_at, n.updated_at)} · ${n.is_published ? "published" : "unpublished"}` })),
    ...(recentMsgs.data ?? []).map((m) => ({ kind: "Message", title: m.subject || `Message from ${m.name}`, href: `/admin/messages`, at: m.created_at, detail: `from ${m.name}` })),
  ]
    .sort((a, b) => +new Date(b.at) - +new Date(a.at))
    .slice(0, 12);

  const stats = [
    { label: "Total visitors", value: a.visitors_total ?? 0, sub: `${a.visitors_today ?? 0} today`, icon: Users, href: "/admin/analytics" },
    { label: "Page views", value: a.views_total ?? 0, sub: `${a.views_today ?? 0} today`, icon: BarChart3, href: "/admin/analytics" },
    { label: "Total projects", value: projects, sub: `${publishedProjects} published`, icon: FolderKanban, href: "/admin/projects" },
    { label: "Total notes", value: notes, sub: "knowledge base", icon: NotebookPen, href: "/admin/notes" },
    { label: "Published notes", value: published, sub: "visible to public", icon: FileCheck2, href: "/admin/notes?status=published" },
    { label: "Draft notes", value: drafts, sub: "private", icon: FilePen, href: "/admin/notes?status=draft" },
    { label: "Total blogs", value: posts, sub: "blog posts", icon: Newspaper, href: "/admin/blogs" },
    { label: "Categories", value: categories, sub: "notes · blogs · projects", icon: Tags, href: "/admin/settings#categories" },
    { label: "Certifications", value: certs, sub: "credentials", icon: Award, href: "/admin/certifications" },
    { label: "Unread messages", value: unread, sub: "contact form", icon: Inbox, href: "/admin/messages" },
    { label: "New suggestions", value: unreadSuggestions, sub: "from visitors", icon: Lightbulb, href: "/admin/suggestions" },
  ];

  return (
    <>
      <AdminPageTitle
        title="Dashboard"
        description="Everything you publish here goes live instantly — no commit or redeploy needed."
        actions={
          <>
            <Link href="/admin/notes/new" className={buttonVariants({ size: "sm" })}><Plus /> New note</Link>
            <Link href="/admin/blogs/new" className={buttonVariants({ size: "sm", variant: "outline" })}><Plus /> New post</Link>
            <Link href="/admin/projects/new" className={buttonVariants({ size: "sm", variant: "outline" })}><Plus /> New project</Link>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="glass card-hover rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{s.label}</span>
              <s.icon className="h-4 w-4 text-violet-500" />
            </div>
            <p className="text-3xl font-bold tabular-nums">{s.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{s.sub}</p>
          </Link>
        ))}
      </div>
      <section className="glass mt-8 rounded-2xl p-6">
        <h2 className="mb-4 font-semibold">Recent activity</h2>
        {activity.length === 0 ? (
          <p className="text-sm text-muted-foreground">No activity yet. Create your first note to get started.</p>
        ) : (
          <ul className="divide-y divide-border">
            {activity.map((a, i) => (
              <li key={i}>
                <Link href={a.href} className="flex items-center gap-3 py-3 hover:opacity-80">
                  <Badge variant={a.kind === "Note" ? "default" : a.kind === "Blog" ? "cyan" : a.kind === "Project" ? "warning" : "secondary"} className="w-16 justify-center">{a.kind}</Badge>
                  <span className="min-w-0 flex-1 truncate text-sm">{a.title}</span>
                  <span className="hidden text-xs text-muted-foreground sm:inline">{a.detail}</span>
                  <span className="w-24 text-right text-xs text-muted-foreground">{timeAgo(a.at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
