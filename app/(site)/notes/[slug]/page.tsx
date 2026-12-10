import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Link2 } from "lucide-react";
import { getNote, getRelatedNotes } from "@/lib/data";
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
  const { data: related } = await getRelatedNotes(note);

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
      backHref="/notes"
      backLabel="All notes"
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
