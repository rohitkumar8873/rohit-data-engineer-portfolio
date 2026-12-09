"use client";
import { useRef } from "react";
import { Bold, Code, Heading2, Heading3, Italic, Link2, List, ListOrdered, Network, Quote, Table, Terminal, Wand2, Info } from "lucide-react";
import { UploadButton } from "./upload-button";
import { ARTICLE_TEMPLATE } from "@/lib/utils/article";

type Snippet = { icon: React.ElementType; label: string; before: string; after?: string; block?: boolean };

const SNIPPETS: Snippet[] = [
  { icon: Heading2, label: "Section heading (H2)", before: "## ", block: true },
  { icon: Heading3, label: "Sub-heading (H3)", before: "### ", block: true },
  { icon: Bold, label: "Bold", before: "**", after: "**" },
  { icon: Italic, label: "Italic", before: "_", after: "_" },
  { icon: Code, label: "Inline code", before: "`", after: "`" },
  { icon: Link2, label: "Link", before: "[", after: "](https://)" },
  { icon: List, label: "Bullet list", before: "- ", block: true },
  { icon: ListOrdered, label: "Numbered list", before: "1. ", block: true },
  { icon: Quote, label: "Quote", before: "> ", block: true },
  { icon: Info, label: "Callout (note/tip/warning/definition)", before: "> [!NOTE]\n> ", block: true },
  { icon: Terminal, label: "SQL code block", before: "```sql\n", after: "\n```", block: true },
  { icon: Terminal, label: "PySpark code block", before: "```pyspark\n", after: "\n```", block: true },
  { icon: Table, label: "Table", before: "| Column A | Column B |\n| --- | --- |\n| value | value |\n", block: true },
  { icon: Network, label: "Diagram (Mermaid)", before: "```mermaid\nflowchart LR\n  A[Source] --> B[Bronze] --> C[Silver] --> D[Gold]\n", after: "```", block: true },
];

export function MarkdownEditor({ value, onChange, folder = "notes", rows = 24, name }: { value: string; onChange: (v: string) => void; folder?: string; rows?: number; name?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const insert = (s: Pick<Snippet, "before" | "after" | "block">) => {
    const ta = ref.current;
    if (!ta) return;
    const { selectionStart: a, selectionEnd: b } = ta;
    const selected = value.slice(a, b);
    const needsNl = s.block && a > 0 && value[a - 1] !== "\n";
    const before = (needsNl ? "\n" : "") + s.before;
    const after = s.after ?? "";
    const next = value.slice(0, a) + before + selected + after + value.slice(b);
    onChange(next);
    requestAnimationFrame(() => {
      ta.focus();
      const pos = a + before.length + selected.length;
      ta.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="overflow-hidden rounded-xl border border-input bg-background/60">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-border p-1.5">
        {SNIPPETS.map((s) => (
          <button key={s.label} type="button" title={s.label} aria-label={s.label} onClick={() => insert(s)} className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground">
            <s.icon className="h-4 w-4" />
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-border" />
        <UploadButton folder={folder} label="Image" onUploaded={(url) => insert({ before: `![Image description](${url})\n`, block: true })} />
        <button
          type="button"
          onClick={() => {
            if (!value.trim() || window.confirm("Insert the article template at the end of your content?")) onChange((value.trim() ? value.trimEnd() + "\n\n" : "") + ARTICLE_TEMPLATE);
          }}
          className="ml-auto flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-violet-500 hover:bg-violet-500/10"
          title="Insert a section skeleton (Definition, Example, SQL, PySpark, Comparison, Diagram, Takeaways, Interview questions)"
        >
          <Wand2 className="h-3.5 w-3.5" /> Article template
        </button>
      </div>
      <textarea
        ref={ref}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        spellCheck
        className="block w-full resize-y bg-transparent p-4 font-mono text-sm leading-6 outline-none"
        placeholder={"Write in Markdown. Start with a one-paragraph definition, then add sections with ## headings.\n\nSections named like “SQL example”, “PySpark example”, “Real-life example”, “Comparison”, “Architecture”, “Key takeaways” or “Interview questions” are styled automatically."}
        onKeyDown={(e) => {
          if (e.key === "Tab") {
            e.preventDefault();
            insert({ before: "  " });
          }
        }}
      />
    </div>
  );
}
