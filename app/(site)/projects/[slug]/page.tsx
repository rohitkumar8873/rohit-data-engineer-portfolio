import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, ExternalLink, GitBranch, GitFork, Star } from "lucide-react";
import { getProject } from "@/lib/data";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Markdown } from "@/components/markdown/markdown";
import { ArticleRenderer } from "@/components/markdown/article-renderer";
import { GithubIcon } from "@/components/layout/icons";
import { ErrorBanner } from "@/components/ui/misc";
import { SuggestionBox } from "@/components/layout/suggestion-box";
import { formatDate, slugify } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

// Rendered on first visit, then cached (ISR) until an admin edit revalidates it.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await getProject(slug);
  return data ? { title: data.title, description: data.description ?? undefined } : { title: "Project not found" };
}

type SectionKey =
  | "business_problem"
  | "in_scope"
  | "out_of_scope"
  | "assumptions"
  | "architecture"
  | "data_ingestion"
  | "transformations"
  | "data_quality"
  | "key_features"
  | "implementation"
  | "phases"
  | "security_notes"
  | "project_structure"
  | "future_improvements";

const SECTIONS: { key: SectionKey; title: string }[] = [
  { key: "business_problem", title: "Business problem" },
  { key: "in_scope", title: "In scope" },
  { key: "out_of_scope", title: "Out of scope" },
  { key: "assumptions", title: "Assumptions" },
  { key: "architecture", title: "Architecture" },
  { key: "data_ingestion", title: "Data ingestion" },
  { key: "transformations", title: "Transformations" },
  { key: "data_quality", title: "Data quality" },
  { key: "key_features", title: "Key features" },
  { key: "implementation", title: "Implementation details" },
  { key: "phases", title: "Phases" },
  { key: "security_notes", title: "Security notes" },
  { key: "project_structure", title: "Project structure" },
  { key: "future_improvements", title: "Future improvements" },
];

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const { data: p, error } = await getProject(slug);
  if (error) return <div className="mx-auto max-w-4xl px-4 py-20"><ErrorBanner message={error} /></div>;
  if (!p) notFound();

  const fixed = SECTIONS.filter((s) => p[s.key]?.trim()).map((s) => ({ id: s.key as string, title: s.title, body: p[s.key] ?? "" }));
  const used = new Set(fixed.map((s) => s.id));
  const extra = (Array.isArray(p.custom_sections) ? p.custom_sections : [])
    .filter((c) => c?.title?.trim() && c?.body?.trim())
    .map((c) => {
      const base = `s-${slugify(c.title) || "section"}`;
      let id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      return { id, title: c.title.trim(), body: c.body };
    });
  const present = [...fixed, ...extra];
  const langTotal = Object.values(p.languages ?? {}).reduce((a, b) => a + b, 0);

  return (
    <article className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6">
      <Link href="/projects" className="mb-8 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All projects
      </Link>
      <header className="mb-10">
        <div className="mb-4 flex flex-wrap gap-2">
          {p.category && <Badge>{p.category.name}</Badge>}
          {p.is_featured && <Badge variant="warning">Featured</Badge>}
          {p.source === "github" && <Badge variant="outline">Synced from GitHub</Badge>}
        </div>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{p.title}</h1>
        {p.description && <p className="mt-4 max-w-3xl text-lg text-muted-foreground">{p.description}</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          {p.github_url && (
            <a href={p.github_url} target="_blank" rel="noreferrer" className={buttonVariants()}>
              <GithubIcon /> View source on GitHub
            </a>
          )}
          {p.demo_url && (
            <a href={p.demo_url} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline" })}>
              <ExternalLink /> Live demo
            </a>
          )}
        </div>
      </header>

      {p.cover_image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.cover_image} alt={`${p.title} cover`} className="mb-10 w-full rounded-2xl border border-border object-cover" />
      )}

      <div className="grid gap-10 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-10">
          {p.architecture_diagram_url && (
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.architecture_diagram_url} alt={`${p.title} architecture diagram`} className="w-full rounded-2xl border border-border bg-white/5" />
              <figcaption className="mt-2 text-center text-xs text-muted-foreground">Architecture diagram</figcaption>
            </figure>
          )}
          {present.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-24">
              <h2 className="mb-4 text-2xl font-bold tracking-tight">{s.title}</h2>
              <ArticleRenderer content={s.body} />
            </section>
          ))}
          {!present.length && p.readme && (
            <section>
              <h2 className="mb-4 text-2xl font-bold tracking-tight">README</h2>
              <div className="glass rounded-2xl p-6">
                <Markdown>{p.readme}</Markdown>
              </div>
            </section>
          )}
          {!present.length && !p.readme && <p className="text-muted-foreground">More details about this project will be added soon. See the source code on GitHub.</p>}
          {p.screenshots?.length > 0 && (
            <section>
              <h2 className="mb-4 text-2xl font-bold tracking-tight">Screenshots</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {p.screenshots.map((src, i) => (
                  <a key={src} href={src} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={`${p.title} screenshot ${i + 1}`} loading="lazy" className="w-full rounded-xl border border-border transition hover:opacity-90" />
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          {p.tech_stack?.length > 0 && (
            <div className="glass rounded-2xl p-5">
              <p className="mb-3 text-sm font-semibold">Technology stack</p>
              <div className="flex flex-wrap gap-2">
                {p.tech_stack.map((t) => (
                  <span key={t} className="rounded-md bg-secondary px-2 py-1 font-mono text-xs">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}
          {p.source === "github" && (
            <div className="glass space-y-3 rounded-2xl p-5 text-sm">
              <p className="font-semibold">Repository</p>
              {p.github_full_name && <p className="font-mono text-xs text-muted-foreground">{p.github_full_name}</p>}
              <div className="flex gap-4">
                <span className="flex items-center gap-1"><Star className="h-4 w-4" /> {p.stars}</span>
                <span className="flex items-center gap-1"><GitFork className="h-4 w-4" /> {p.forks}</span>
                {p.default_branch && <span className="flex items-center gap-1"><GitBranch className="h-4 w-4" /> {p.default_branch}</span>}
              </div>
              {p.github_pushed_at && (
                <p className="flex items-center gap-1 text-muted-foreground"><Calendar className="h-4 w-4" /> Last updated {formatDate(p.github_pushed_at)}</p>
              )}
              {langTotal > 0 && (
                <div>
                  <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-muted">
                    {Object.entries(p.languages).map(([l, b], i) => (
                      <span key={l} title={l} style={{ width: `${(b / langTotal) * 100}%`, background: `hsl(${(260 + i * 47) % 360} 80% 60%)` }} />
                    ))}
                  </div>
                  <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                    {Object.entries(p.languages).map(([l, b]) => (
                      <li key={l}>{l} · {((b / langTotal) * 100).toFixed(1)}%</li>
                    ))}
                  </ul>
                </div>
              )}
              {p.topics?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {p.topics.map((t) => <Badge key={t} variant="cyan">{t}</Badge>)}
                </div>
              )}
            </div>
          )}
          {present.length > 1 && (
            <nav className="glass rounded-2xl p-5 text-sm" aria-label="Project sections">
              <p className="mb-2 font-semibold">On this page</p>
              <ul className="space-y-1">
                {present.map((s) => (
                  <li key={s.id}><a href={`#${s.id}`} className="text-muted-foreground hover:text-foreground">{s.title}</a></li>
                ))}
              </ul>
            </nav>
          )}
        </aside>
      </div>
      <div className="max-w-3xl">
        <SuggestionBox type="project" id={p.id} />
      </div>
    </article>
  );
}
