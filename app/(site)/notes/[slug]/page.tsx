import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, FolderOpen, Link2 } from "lucide-react";
import { getChapters, getNote, getRelatedNotes, type Chapter } from "@/lib/data";
import { ArticleLayout } from "@/components/notes/note-article";
import { ShareButtons } from "@/components/layout/share-buttons";
import { SuggestionBox } from "@/components/layout/suggestion-box";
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
  const { data } = await getNote(slug);
  return data ? { title: data.title, description: data.summary ?? excerpt(data.content, 160) } : { title: "Note not found" };
}

export default async function NotePage({ params }: Props) {
  const { slug } = await params;
  const { data: note, error } = await getNote(slug);
  if (error) return <div className="mx-auto max-w-4xl px-4 py-20"><ErrorBanner message={error} /></div>;
  if (!note) notFound();
  const [{ data: related }, chapters] = await Promise.all([
    getRelatedNotes(note),
    note.folder_id ? getChapters(note.folder_id).catch(() => [] as Chapter[]) : Promise.resolve([] as Chapter[]),
  ]);
  const folder = note.folder ?? null;
  const idx = chapters.findIndex((c) => c.id === note.id);
  const prev = idx > 0 ? chapters[idx - 1] : null;
  const next = idx >= 0 && idx < chapters.length - 1 ? chapters[idx + 1] : null;
  const chapterLabel = (c: Chapter, i: number) => `Chapter ${c.chapter_number ?? i + 1}`;

  const eyebrow = folder ? (
    <p className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground" data-testid="chapter-breadcrumb">
      <FolderOpen className="h-4 w-4 text-violet-500" />
      <Link href={`/notes/folders/${folder.slug}`} className="hover:text-foreground">{folder.name}</Link>
      {idx >= 0 && <><span aria-hidden>›</span><span>{chapterLabel(chapters[idx], idx)} of {chapters.length}</span></>}
    </p>
  ) : null;

  const chapterNav =
    folder && (prev || next) ? (
      <nav className="mt-12 grid gap-3 sm:grid-cols-2" aria-label="Chapters">
        {prev ? (
          <Link href={`/notes/${prev.slug}`} className="glass card-hover rounded-xl p-4">
            <span className="flex items-center gap-1 text-xs text-muted-foreground"><ChevronLeft className="h-3.5 w-3.5" /> Previous · {chapterLabel(prev, idx - 1)}</span>
            <span className="mt-1 block font-medium">{prev.title}</span>
          </Link>
        ) : <span />}
        {next && (
          <Link href={`/notes/${next.slug}`} className="glass card-hover rounded-xl p-4 text-right">
            <span className="flex items-center justify-end gap-1 text-xs text-muted-foreground">Next · {chapterLabel(next, idx + 1)} <ChevronRight className="h-3.5 w-3.5" /></span>
            <span className="mt-1 block font-medium">{next.title}</span>
          </Link>
        )}
      </nav>
    ) : null;

  const chapterList =
    folder && chapters.length > 1 ? (
      <div className="glass rounded-2xl p-4 text-sm">
        <Link href={`/notes/folders/${folder.slug}`} className="mb-2 block font-semibold hover:text-violet-500">{folder.name}</Link>
        <ol className="space-y-1">
          {chapters.map((c, i) => (
            <li key={c.id}>
              <Link href={`/notes/${c.slug}`} className={c.id === note.id ? "font-medium text-violet-500" : "text-muted-foreground hover:text-foreground"} aria-current={c.id === note.id ? "page" : undefined}>
                {c.chapter_number ?? i + 1}. {c.title}
              </Link>
            </li>
          ))}
        </ol>
      </div>
    ) : null;

  const relatedBlock =
    related.length > 0 ? (
      <section className="scroll-mt-24 pt-10" id="related-topics">
        <h2 className="mb-5 flex items-center gap-3 text-2xl font-bold tracking-tight">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-500/10 text-slate-500"><Link2 className="h-5 w-5" /></span>
          Related topics
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {related.map((r) => (
            <li key={r.id}>
              <Link href={`/notes/${r.slug}`} className="glass card-hover block rounded-xl p-4">
                <p className="font-medium">{r.title}</p>
                {r.category && <p className="mt-1 text-xs text-muted-foreground">{r.category.name} · {r.reading_time} min</p>}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <ArticleLayout
      data={note}
      backHref={folder ? `/notes/folders/${folder.slug}` : "/notes"}
      backLabel={folder ? folder.name : "All notes"}
      eyebrow={eyebrow}
      asideTop={chapterList}
      afterContent={chapterNav}
      tagBase="/notes"
      related={relatedBlock}
      footer={
        <div className="mt-12 border-t border-border pt-6">
          <ShareButtons url={`${SITE_URL}/notes/${note.slug}`} title={note.title} />
          <SuggestionBox type="note" id={note.id} />
        </div>
      }
    />
  );
}
