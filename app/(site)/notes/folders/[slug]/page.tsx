import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Clock } from "lucide-react";
import { getFolder } from "@/lib/data";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorBanner } from "@/components/ui/misc";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await getFolder(slug);
  return data ? { title: `${data.folder.name} · Notes`, description: data.folder.description ?? `Chapter-wise notes on ${data.folder.name}.` } : { title: "Folder not found" };
}

export default async function FolderPage({ params }: Props) {
  const { slug } = await params;
  const { data, error } = await getFolder(slug);
  if (error) return <div className="mx-auto max-w-4xl px-4 py-20"><ErrorBanner message={error} /></div>;
  if (!data) notFound();
  const { folder, chapters } = data;
  const total = chapters.reduce((a, c) => a + (c.reading_time ?? 0), 0);

  return (
    <>
      <PageHeader eyebrow="// notes folder" title={folder.name} description={folder.description ?? undefined} />
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="mb-8 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <Link href="/notes" className="inline-flex items-center gap-1 hover:text-foreground"><ArrowLeft className="h-4 w-4" /> All notes</Link>
          <span className="flex items-center gap-1"><BookOpen className="h-4 w-4" /> {chapters.length} chapter{chapters.length === 1 ? "" : "s"}</span>
          <span className="flex items-center gap-1"><Clock className="h-4 w-4" /> {total} min total</span>
        </div>
        {chapters.length === 0 ? (
          <EmptyState icon={<BookOpen className="h-6 w-6" />} title="No chapters published yet" />
        ) : (
          <ol className="space-y-3" data-testid="chapter-list">
            {chapters.map((c, i) => (
              <li key={c.id}>
                <Link href={`/notes/${c.slug}`} className="glass card-hover flex items-start gap-4 rounded-2xl p-5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-500/10 font-mono text-sm font-semibold text-violet-500">
                    {c.chapter_number ?? i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{c.title}</span>
                    {c.summary && <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">{c.summary}</span>}
                    <span className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3.5 w-3.5" /> {c.reading_time} min read</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  );
}
