import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  Flame,
  GitCompareArrows,
  Info,
  Lightbulb,
  Link2,
  ListChecks,
  MessageCircleQuestion,
  Network,
  Quote,
  Sparkles,
  Code2,
  Footprints,
  type LucideIcon,
} from "lucide-react";
import { Markdown } from "./markdown";
import { CodeTabs } from "./code-tabs";
import { Mermaid } from "./mermaid";
import { LANG_LABEL, highlight } from "./highlight";
import { parseArticle, parseQuestions, type CalloutVariant, type Chunk, type SectionKind } from "@/lib/utils/article";
import { cn } from "@/lib/utils";

const SECTION_STYLE: Record<SectionKind, { icon: LucideIcon; label?: string; accent: string }> = {
  definition: { icon: BookOpen, accent: "text-violet-500" },
  introduction: { icon: Info, accent: "text-sky-500" },
  example: { icon: Lightbulb, accent: "text-amber-500" },
  sql: { icon: Database, accent: "text-cyan-500" },
  pyspark: { icon: Flame, accent: "text-orange-500" },
  python: { icon: Code2, accent: "text-blue-500" },
  comparison: { icon: GitCompareArrows, accent: "text-fuchsia-500" },
  architecture: { icon: Network, accent: "text-indigo-500" },
  takeaways: { icon: ListChecks, accent: "text-emerald-500" },
  interview: { icon: MessageCircleQuestion, accent: "text-rose-500" },
  related: { icon: Link2, accent: "text-slate-500" },
  steps: { icon: Footprints, accent: "text-teal-500" },
  pitfalls: { icon: AlertTriangle, accent: "text-amber-600" },
  default: { icon: Sparkles, accent: "text-violet-400" },
};

const CALLOUT_STYLE: Record<CalloutVariant, { icon: LucideIcon; title: string; cls: string }> = {
  definition: { icon: BookOpen, title: "Definition", cls: "border-violet-500/40 bg-violet-500/[0.07] [&_.ci]:text-violet-500" },
  note: { icon: Info, title: "Note", cls: "border-sky-500/40 bg-sky-500/[0.07] [&_.ci]:text-sky-500" },
  tip: { icon: Lightbulb, title: "Tip", cls: "border-emerald-500/40 bg-emerald-500/[0.07] [&_.ci]:text-emerald-500" },
  important: { icon: Sparkles, title: "Important", cls: "border-fuchsia-500/40 bg-fuchsia-500/[0.07] [&_.ci]:text-fuchsia-500" },
  warning: { icon: AlertTriangle, title: "Warning", cls: "border-amber-500/40 bg-amber-500/[0.07] [&_.ci]:text-amber-500" },
  caution: { icon: AlertTriangle, title: "Caution", cls: "border-red-500/40 bg-red-500/[0.07] [&_.ci]:text-red-500" },
  example: { icon: Lightbulb, title: "Example", cls: "border-amber-500/40 bg-amber-500/[0.07] [&_.ci]:text-amber-500" },
};

export function Callout({ variant, title, children }: { variant: CalloutVariant; title?: string; children: React.ReactNode }) {
  const s = CALLOUT_STYLE[variant];
  return (
    <aside className={cn("not-prose my-6 rounded-xl border-l-4 border p-5", s.cls)}>
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <s.icon className="ci h-4 w-4" /> {title ?? s.title}
      </p>
      <div className="[&_.article]:text-[15px] [&_.article_p]:my-1">{children}</div>
    </aside>
  );
}

function RenderChunks({ chunks }: { chunks: Chunk[] }) {
  return (
    <>
      {chunks.map((c, i) => {
        if (c.type === "markdown") return <Markdown key={i}>{c.text}</Markdown>;
        if (c.type === "mermaid") return <Mermaid key={i} code={c.code} />;
        if (c.type === "callout")
          return (
            <Callout key={i} variant={c.variant} title={c.title}>
              <Markdown>{c.text}</Markdown>
            </Callout>
          );
        return (
          <CodeTabs
            key={i}
            tabs={c.blocks.map((b) => ({
              label: LANG_LABEL[b.lang] ?? b.lang.toUpperCase(),
              title: b.title,
              code: b.code,
              html: highlight(b.code, b.lang),
            }))}
          />
        );
      })}
    </>
  );
}

function TakeawayList({ raw }: { raw: string }) {
  const items = raw
    .split("\n")
    .filter((l) => /^\s*([-*+]|\d+[.)])\s+/.test(l))
    .map((l) => l.replace(/^\s*([-*+]|\d+[.)])\s+/, ""));
  if (!items.length) return null;
  return (
    <ul className="not-prose grid gap-3 sm:grid-cols-2">
      {items.map((t, i) => (
        <li key={i} className="flex gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-4 text-sm">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
          <Markdown className="prose-p:my-0 text-sm">{t}</Markdown>
        </li>
      ))}
    </ul>
  );
}

function InterviewList({ raw }: { raw: string }) {
  const qs = parseQuestions(raw);
  if (!qs.length) return null;
  return (
    <div className="not-prose space-y-3">
      {qs.map((q, i) => (
        <details key={i} className="group glass rounded-xl p-4 open:border-rose-500/30">
          <summary className="flex cursor-pointer list-none items-start gap-3 font-medium">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-rose-500/10 font-mono text-xs text-rose-500">Q{i + 1}</span>
            <span className="flex-1">{q.q}</span>
            {q.a && <span className="text-muted-foreground transition-transform group-open:rotate-45">+</span>}
          </summary>
          {q.a && (
            <div className="mt-3 pl-9">
              <RenderChunks chunks={[{ type: "markdown", text: q.a }]} />
            </div>
          )}
        </details>
      ))}
    </div>
  );
}

/**
 * The automatic styling engine (render half). Feed it the note's Markdown;
 * it renders a structured technical article.
 */
export function ArticleRenderer({ content, related }: { content: string; related?: React.ReactNode }) {
  const article = parseArticle(content);
  const hasRelatedSection = article.sections.some((s) => s.kind === "related");

  return (
    <div className="article-body">
      {article.lead && (
        <Callout variant={article.lead.label === "Definition" ? "definition" : "note"} title={article.lead.label}>
          <Markdown className="text-base">{article.lead.text}</Markdown>
        </Callout>
      )}
      <RenderChunks chunks={article.intro} />

      {article.sections.map((s) => {
        const style = SECTION_STYLE[s.kind];
        const specialList =
          (s.kind === "takeaways" && /^\s*([-*+]|\d+[.)])\s+/m.test(s.raw) && s.chunks.length === 1 && s.chunks[0].type === "markdown") ||
          (s.kind === "interview" && parseQuestions(s.raw).length > 0);
        return (
          <section key={s.id} id={s.id} className="scroll-mt-24 pt-10" aria-labelledby={`${s.id}-h`}>
            <h2 id={`${s.id}-h`} className="mb-5 flex items-center gap-3 text-2xl font-bold tracking-tight">
              <span className={cn("grid h-9 w-9 place-items-center rounded-lg bg-current/10", style.accent)}>
                <style.icon className="h-5 w-5" />
              </span>
              {s.title}
            </h2>
            {s.kind === "definition" && s.chunks.length > 0 && s.chunks[0].type === "markdown" ? (
              <>
                <Callout variant="definition">
                  <Markdown>{s.chunks[0].text}</Markdown>
                </Callout>
                <RenderChunks chunks={s.chunks.slice(1)} />
              </>
            ) : s.kind === "example" && s.chunks.every((c) => c.type === "markdown") ? (
              <div className="not-prose rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-500/[0.08] to-transparent p-5">
                <Quote className="mb-2 h-5 w-5 text-amber-500" />
                <RenderChunks chunks={s.chunks} />
              </div>
            ) : specialList && s.kind === "takeaways" ? (
              <TakeawayList raw={s.raw} />
            ) : specialList && s.kind === "interview" ? (
              <InterviewList raw={s.raw} />
            ) : (
              <RenderChunks chunks={s.chunks} />
            )}
          </section>
        );
      })}

      {related && !hasRelatedSection ? related : null}
    </div>
  );
}

export function TableOfContents({ content }: { content: string }) {
  const { toc } = parseArticle(content);
  if (toc.length < 2) return null;
  return (
    <nav aria-label="On this page" className="text-sm">
      <p className="mb-3 font-mono text-xs uppercase tracking-widest text-muted-foreground">On this page</p>
      <ul className="space-y-1 border-l border-border">
        {toc.map((t) => {
          const Icon = SECTION_STYLE[t.kind].icon;
          return (
            <li key={t.id}>
              <a href={`#${t.id}`} className="-ml-px flex items-center gap-2 border-l border-transparent py-1 pl-4 text-muted-foreground hover:border-violet-500 hover:text-foreground">
                <Icon className={cn("h-3.5 w-3.5", SECTION_STYLE[t.kind].accent)} />
                {t.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
