/**
 * Automatic styling engine – parsing half.
 *
 * Turns plain Markdown written in the admin editor into a structured
 * article: intro, typed sections, code groups, callouts, diagrams.
 * It only re-arranges and labels the author's own content; it never
 * generates new text.
 */

export type SectionKind =
  | "definition"
  | "introduction"
  | "example"
  | "sql"
  | "pyspark"
  | "python"
  | "comparison"
  | "architecture"
  | "takeaways"
  | "interview"
  | "related"
  | "steps"
  | "pitfalls"
  | "default";

export type Chunk =
  | { type: "markdown"; text: string }
  | { type: "code"; blocks: { lang: string; title?: string; code: string }[] }
  | { type: "mermaid"; code: string }
  | { type: "callout"; variant: CalloutVariant; title?: string; text: string };

export type CalloutVariant = "note" | "tip" | "important" | "warning" | "caution" | "definition" | "example";

export interface ArticleSection {
  id: string;
  title: string;
  kind: SectionKind;
  chunks: Chunk[];
  raw: string;
}

export interface ParsedArticle {
  lead: { label: "Definition" | "Introduction"; text: string } | null;
  intro: Chunk[];
  sections: ArticleSection[];
  toc: { id: string; title: string; kind: SectionKind }[];
}

const KIND_RULES: [RegExp, SectionKind][] = [
  [/^(definition|what is|what are|meaning)\b/i, "definition"],
  [/^(intro|introduction|overview|background)\b/i, "introduction"],
  [/(pyspark|spark ?sql|dataframe api|spark example|databricks example)/i, "pyspark"],
  [/\bsql\b/i, "sql"],
  [/\bpython\b/i, "python"],
  [/(real[- ]?(life|world)|example|use ?case|scenario|analogy)/i, "example"],
  [/(comparison|compare|\bvs\.?\b|versus|difference|differences|types of)/i, "comparison"],
  [/(architecture|diagram|flow|design|pipeline)/i, "architecture"],
  [/(takeaway|summary|tl;?dr|key points|remember|conclusion|cheat ?sheet)/i, "takeaways"],
  [/(interview|faq|questions|q ?& ?a)/i, "interview"],
  [/(related|see also|further reading|references|resources)/i, "related"],
  [/(steps|how to|implementation|procedure|walkthrough)/i, "steps"],
  [/(pitfall|mistake|gotcha|caveat|warning|best practice)/i, "pitfalls"],
];

export function detectKind(title: string): SectionKind {
  for (const [re, kind] of KIND_RULES) if (re.test(title)) return kind;
  return "default";
}

export function headingId(text: string, used: Set<string>) {
  const base =
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim()
      .replace(/\s+/g, "-") || "section";
  let id = base;
  let n = 1;
  while (used.has(id)) id = `${base}-${n++}`;
  used.add(id);
  return id;
}

const CALLOUT_RE = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION|DEFINITION|EXAMPLE)\]\s*(.*)$/i;
const BOLD_CALLOUT_RE = /^\*\*(Note|Tip|Important|Warning|Caution|Definition|Example)s?:?\*\*:?\s*(.*)$/i;

/** Splits markdown into markdown / code-group / mermaid / callout chunks. */
export function chunkMarkdown(md: string): Chunk[] {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const chunks: Chunk[] = [];
  let buf: string[] = [];
  const flush = () => {
    const text = buf.join("\n").trim();
    if (text) chunks.push({ type: "markdown", text });
    buf = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = /^(```+|~~~+)\s*([\w#+.-]*)\s*(.*)$/.exec(line);
    if (fence) {
      const marker = fence[1];
      const lang = (fence[2] || "text").toLowerCase();
      const title = fence[3]?.replace(/^title=/, "").replace(/^["']|["']$/g, "").trim() || undefined;
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith(marker)) body.push(lines[i++]);
      i++; // closing fence
      const code = body.join("\n");
      if (lang === "mermaid") {
        flush();
        chunks.push({ type: "mermaid", code });
        continue;
      }
      // Merge consecutive code blocks (only blank lines between) into tabs.
      const prev = chunks[chunks.length - 1];
      const onlyBlank = buf.every((l) => !l.trim());
      if (prev && prev.type === "code" && onlyBlank) {
        buf = [];
        prev.blocks.push({ lang, title, code });
      } else {
        flush();
        chunks.push({ type: "code", blocks: [{ lang, title, code }] });
      }
      continue;
    }

    if (line.startsWith(">")) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) quote.push(lines[i++].replace(/^>\s?/, ""));
      const first = quote[0]?.trim() ?? "";
      const m = CALLOUT_RE.exec(first) ?? BOLD_CALLOUT_RE.exec(first);
      if (m) {
        flush();
        const variant = m[1].toLowerCase() as CalloutVariant;
        const rest = [m[2], ...quote.slice(1)].join("\n").trim();
        chunks.push({ type: "callout", variant, text: rest });
      } else {
        buf.push(...quote.map((q) => `> ${q}`));
      }
      continue;
    }

    buf.push(line);
    i++;
  }
  flush();
  return chunks;
}

const DEFINITION_HINT = /\b(is|are|refers to|means|maintains|represents|stores|describes|defines|is used|allows|enables|provides)\b/i;

export function parseArticle(markdown: string): ParsedArticle {
  const md = (markdown ?? "").replace(/\r\n/g, "\n").trim();
  const lines = md.split("\n");
  const used = new Set<string>();
  const introLines: string[] = [];
  const sections: { title: string; lines: string[] }[] = [];
  let inFence = false;

  for (const line of lines) {
    if (/^(```|~~~)/.test(line)) inFence = !inFence;
    const h2 = !inFence && /^##\s+(.+?)\s*#*$/.exec(line);
    // A leading H1 is redundant with the page title – skip it.
    if (!inFence && /^#\s+/.test(line) && !sections.length && !introLines.some((l) => l.trim())) continue;
    if (h2) {
      sections.push({ title: h2[1].trim(), lines: [] });
      continue;
    }
    if (sections.length) sections[sections.length - 1].lines.push(line);
    else introLines.push(line);
  }

  // Lead paragraph = first plain paragraph of the intro.
  let lead: ParsedArticle["lead"] = null;
  const introText = introLines.join("\n").trim();
  let rest = introText;
  const paragraphs = introText.split(/\n\s*\n/);
  const first = paragraphs[0]?.trim() ?? "";
  if (first && !/^(```|~~~|>|\||[-*+] |\d+\. |!\[|#)/.test(first)) {
    const hasDefinitionSection = sections.some((s) => detectKind(s.title) === "definition");
    const firstSentence = first.split(/(?<=[.!?])\s/)[0] ?? first;
    lead = {
      label: !hasDefinitionSection && DEFINITION_HINT.test(firstSentence) ? "Definition" : "Introduction",
      text: first,
    };
    rest = paragraphs.slice(1).join("\n\n").trim();
  }

  const parsedSections: ArticleSection[] = sections.map((s) => {
    const raw = s.lines.join("\n").trim();
    return { id: headingId(s.title, used), title: s.title, kind: detectKind(s.title), chunks: chunkMarkdown(raw), raw };
  });

  return {
    lead,
    intro: chunkMarkdown(rest),
    sections: parsedSections,
    toc: parsedSections.map(({ id, title, kind }) => ({ id, title, kind })),
  };
}

/** Parses interview Q&A: "### Question" + answer, or "**Q:** ... **A:** ...", or "1. Question" lists. */
export function parseQuestions(raw: string): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = [];
  const byH3 = raw.split(/^###\s+/m).slice(1);
  if (byH3.length) {
    for (const block of byH3) {
      const [q, ...a] = block.split("\n");
      out.push({ q: q.trim(), a: a.join("\n").trim() });
    }
    return out;
  }
  const qa = [...raw.matchAll(/\*{0,2}Q(?:uestion)?\s*\d*[:.)]\*{0,2}\s*([\s\S]+?)\n+\s*\*{0,2}A(?:nswer)?[:.)]\*{0,2}\s*([\s\S]+?)(?=\n+\s*\*{0,2}Q(?:uestion)?\s*\d*[:.)]|$)/gi)];
  if (qa.length) return qa.map((m) => ({ q: m[1].trim(), a: m[2].trim() }));
  // Plain list of questions (no answers): each list item is a question.
  const items = raw.split("\n").filter((l) => /^\s*([-*+]|\d+[.)])\s+/.test(l));
  if (items.length) return items.map((l) => ({ q: l.replace(/^\s*([-*+]|\d+[.)])\s+/, "").trim(), a: "" }));
  return out;
}

export const ARTICLE_TEMPLATE = `Write a one-paragraph definition or introduction here.

## Real-life example

Describe a real-world scenario.

## SQL example

\`\`\`sql
SELECT 1;
\`\`\`

## PySpark example

\`\`\`python
df = spark.table("my_table")
\`\`\`

## Comparison

| Aspect | Option A | Option B |
| --- | --- | --- |
| ... | ... | ... |

## Architecture

\`\`\`mermaid
flowchart LR
  Source --> Bronze --> Silver --> Gold
\`\`\`

## Key takeaways

- First takeaway
- Second takeaway

## Interview questions

### Question one?
Answer one.

### Question two?
Answer two.
`;
