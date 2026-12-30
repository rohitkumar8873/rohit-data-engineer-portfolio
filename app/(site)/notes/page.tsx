import type { Metadata } from "next";
import Link from "next/link";
import { NotebookPen } from "lucide-react";
import { getCategories, getFolders, getNotes, getNoteTags } from "@/lib/data";
import { FolderCard } from "@/components/notes/folder-card";
import { Batch } from "@/components/ui/batch";
import { PageHeader } from "@/components/layout/page-header";
import { FilterBar } from "@/components/layout/filter-bar";
import { NoteCard } from "@/components/notes/note-card";
import { EmptyState, ErrorBanner } from "@/components/ui/misc";
import { RealtimeRefresh } from "@/components/layout/realtime-refresh";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Technical Notes", description: "A knowledge base on Python, SQL, PySpark, Databricks, Delta Lake, Kafka and data engineering." };

export default async function NotesPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string; tag?: string }> }) {
  const { category, q, tag } = await searchParams;
  const filtering = Boolean(category || q || tag);
  const [notes, categories, tags, folders] = await Promise.all([
    getNotes({ category, q: q?.slice(0, 100), tag, unfiled: !filtering }),
    getCategories("note"),
    getNoteTags(),
    filtering ? Promise.resolve({ data: [], error: null }) : getFolders(),
  ]);
  const pinned = notes.data.filter((n) => n.is_pinned);
  const rest = notes.data.filter((n) => !n.is_pinned);
  const hasFolders = folders.data.length > 0;

  return (
    <>
      <RealtimeRefresh tables={["notes"]} />
      <PageHeader eyebrow="// knowledge base" title="Technical Notes" description="Concise, structured notes on the data engineering stack — written for revision and interviews." />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <FilterBar basePath="/notes" categories={categories.data} activeCategory={category} q={q} placeholder="Search notes (full-text)…" extra={{ tag }} />
        {tags.data.length > 0 && (
          <div className="-mt-6 mb-10 flex flex-wrap gap-2">
            {tags.data.map((t) => (
              <Link
                key={t.id}
                href={tag === t.slug ? "/notes" : `/notes?tag=${t.slug}`}
                className={cn("font-mono text-xs", tag === t.slug ? "text-violet-500" : "text-muted-foreground hover:text-foreground")}
              >
                #{t.slug} <span className="opacity-60">{t.count}</span>
              </Link>
            ))}
          </div>
        )}
        <ErrorBanner message={notes.error ?? folders.error} className="mb-6" />
        {hasFolders && (
          <section className="mb-14" aria-labelledby="folders-heading">
            <h2 id="folders-heading" className="mb-4 font-mono text-xs uppercase tracking-widest text-muted-foreground">Folders</h2>
            <Batch className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {folders.data.map((f) => (
                <FolderCard key={f.id} folder={f} />
              ))}
            </Batch>
          </section>
        )}
        {hasFolders && notes.data.length > 0 && <h2 className="mb-4 font-mono text-xs uppercase tracking-widest text-muted-foreground">Other notes</h2>}
        {notes.data.length === 0 ? (
          hasFolders ? null :
          <EmptyState icon={<NotebookPen className="h-6 w-6" />} title="No notes found" description={q || category || tag ? "Try a different search, tag or category." : "Published notes will appear here."} />
        ) : (
          <>
            {pinned.length > 0 && (
              <section className="mb-12">
                <h2 className="mb-4 font-mono text-xs uppercase tracking-widest text-muted-foreground">Pinned</h2>
                <Batch className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {pinned.map((n) => (
                    <NoteCard key={n.id} note={n} />
                  ))}
                </Batch>
              </section>
            )}
            <Batch className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((n) => (
                <NoteCard key={n.id} note={n} />
              ))}
            </Batch>
          </>
        )}
      </div>
    </>
  );
}
