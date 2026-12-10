import Link from "next/link";
import { ArrowLeft, Calendar, Clock, RefreshCw, UserRound } from "lucide-react";
import { ArticleRenderer, TableOfContents } from "@/components/markdown/article-renderer";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import type { Tag } from "@/lib/types";

export interface ArticleData {
  title: string;
  summary?: string | null;
  content: string;
  cover_image?: string | null;
  reading_time: number;
  published_at?: string | null;
  updated_at?: string | null;
  category?: { name: string; slug: string; color?: string | null } | null;
  tags?: Tag[];
  author_name?: string | null;
}

/** Shared article layout for notes and blog posts (also used for admin preview). */
export function ArticleLayout({
  data,
  backHref,
  backLabel,
  related,
  footer,
  preview = false,
  tagBase,
  eyebrow,
  asideTop,
  afterContent,
}: {
  data: ArticleData;
  backHref: string;
  backLabel: string;
  related?: React.ReactNode;
  footer?: React.ReactNode;
  preview?: boolean;
  tagBase?: string;
  /** Shown above the title, e.g. "PySpark › Chapter 3". */
  eyebrow?: React.ReactNode;
  /** Shown above the table of contents, e.g. the folder's chapter list. */
  asideTop?: React.ReactNode;
  /** Shown right after the article body, e.g. previous / next chapter. */
  afterContent?: React.ReactNode;
}) {
  return (
    <article className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6">
      {!preview && (
        <Link href={backHref} className="mb-8 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {backLabel}
        </Link>
      )}
      <header className="relative mb-10 overflow-hidden rounded-3xl border border-border p-8 sm:p-12">
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-br from-violet-600/20 via-indigo-600/10 to-cyan-500/20" />
        <div aria-hidden className="bg-grid absolute inset-0 -z-10 opacity-60" />
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {data.category && <Badge>{data.category.name}</Badge>}
          {data.tags?.map((t) =>
            tagBase ? (
              <Link key={t.id} href={`${tagBase}?tag=${t.slug}`}>
                <Badge variant="outline">#{t.slug}</Badge>
              </Link>
            ) : (
              <Badge key={t.id} variant="outline">#{t.slug}</Badge>
            ),
          )}
        </div>
        {eyebrow}
        <h1 className="max-w-4xl text-3xl font-bold tracking-tight sm:text-5xl">{data.title}</h1>
        {data.summary && <p className="mt-4 max-w-3xl text-lg text-muted-foreground">{data.summary}</p>}
        <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          {data.author_name && <span className="flex items-center gap-1.5"><UserRound className="h-4 w-4" /> By {data.author_name}</span>}
          <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" /> {data.reading_time} min read</span>
          {data.published_at && <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4" /> {formatDate(data.published_at)}</span>}
          {data.updated_at && data.published_at && new Date(data.updated_at).getTime() - new Date(data.published_at).getTime() > 86400000 && (
            <span className="flex items-center gap-1.5"><RefreshCw className="h-4 w-4" /> Updated {formatDate(data.updated_at)}</span>
          )}
        </div>
      </header>
      {data.cover_image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={data.cover_image} alt="" className="mb-10 max-h-[420px] w-full rounded-2xl border border-border object-cover" />
      )}
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_240px]">
        <div className="min-w-0 max-w-3xl">
          <ArticleRenderer content={data.content} related={related} />
          {afterContent}
          {footer}
        </div>
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-6">
            {asideTop}
            <TableOfContents content={data.content} />
          </div>
        </aside>
      </div>
    </article>
  );
}
