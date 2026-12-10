import Link from "next/link";
import { ExternalLink, Lightbulb, Mail, MailOpen, Pencil, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { AdminPageTitle } from "@/components/admin/page-title";
import { ActionButton } from "@/components/admin/action-button";
import { deleteSuggestion, setSuggestionRead } from "@/app/admin/actions/suggestions";
import { EmptyState } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import type { Suggestion } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Suggestions" };

const PUBLIC: Record<Suggestion["content_type"], string> = { note: "/notes", blog: "/blogs", project: "/projects" };
const ADMIN: Record<Suggestion["content_type"], string> = { note: "/admin/notes", blog: "/admin/blogs", project: "/admin/projects" };
const LABEL: Record<Suggestion["content_type"], string> = { note: "Note", blog: "Blog", project: "Project" };

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const { supabase } = await requireAdmin();
  let q = supabase.from("suggestions").select("*").order("created_at", { ascending: false }).limit(300);
  if (type === "note" || type === "blog" || type === "project") q = q.eq("content_type", type);
  const { data } = await q;
  const items = (data ?? []) as Suggestion[];
  return (
    <>
      <AdminPageTitle title="Suggestions" description="Improvement ideas visitors sent from your notes, blog posts and projects. Only you can see them." />
      <nav className="mb-6 flex flex-wrap gap-2 text-sm">
        {[["", "All"], ["note", "Notes"], ["blog", "Blogs"], ["project", "Projects"]].map(([v, l]) => (
          <Link key={v} href={v ? `/admin/suggestions?type=${v}` : "/admin/suggestions"} className={`rounded-full border px-3 py-1 ${(type ?? "") === v ? "border-violet-500 text-violet-500" : "border-border text-muted-foreground"}`}>{l}</Link>
        ))}
      </nav>
      {items.length === 0 ? (
        <EmptyState icon={<Lightbulb className="h-6 w-6" />} title="No suggestions yet" description="Visitors can send one from the bottom of any published note, blog post or project." />
      ) : (
        <ul className="space-y-3">
          {items.map((s) => (
            <li key={s.id} className={`glass rounded-2xl p-5 ${s.is_read ? "opacity-75" : ""}`}>
              <div className="flex flex-wrap items-start gap-3">
                <div className="mr-auto min-w-0">
                  <p className="font-medium">
                    <Badge variant="secondary" className="mr-2">{LABEL[s.content_type]}</Badge>
                    {s.content_title ?? "(deleted item)"} {!s.is_read && <Badge className="ml-2">new</Badge>}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {s.name}
                    {s.email && <> · <a className="text-violet-500 hover:underline" href={`mailto:${s.email}?subject=${encodeURIComponent("Re: your suggestion on " + (s.content_title ?? "my portfolio"))}`}>{s.email}</a></>}
                    {" · "}{formatDate(s.created_at, { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
                {s.content_slug && (
                  <Link href={`${PUBLIC[s.content_type]}/${s.content_slug}`} target="_blank" title="View page" aria-label="View page" className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-accent"><ExternalLink className="h-4 w-4" /></Link>
                )}
                <Link href={`${ADMIN[s.content_type]}/${s.content_id}`} title="Edit this item" aria-label="Edit this item" className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-accent"><Pencil className="h-4 w-4" /></Link>
                <ActionButton variant="ghost" size="icon" title={s.is_read ? "Mark unread" : "Mark read"} aria-label={s.is_read ? "Mark unread" : "Mark read"} action={setSuggestionRead.bind(null, s.id, !s.is_read)}>
                  {s.is_read ? <Mail /> : <MailOpen />}
                </ActionButton>
                <ActionButton variant="ghost" size="icon" aria-label="Delete" confirm="Delete this suggestion?" action={deleteSuggestion.bind(null, s.id)}>
                  <Trash2 className="text-red-500" />
                </ActionButton>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm">{s.message}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
