import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import rehypeHighlight from "rehype-highlight";
import { cn } from "@/lib/utils";

/**
 * Safe Markdown renderer. Raw HTML in content is NOT rendered (no rehype-raw),
 * the output is sanitized, and javascript: URLs are stripped by react-markdown.
 */
const components: Components = {
  table: ({ children }) => (
    <div className="not-prose my-6 overflow-x-auto rounded-xl border border-border">
      <table className="w-full border-collapse text-left text-sm [&_td]:border-t [&_td]:border-border [&_td]:px-4 [&_td]:py-2.5 [&_th]:bg-violet-500/10 [&_th]:px-4 [&_th]:py-2.5 [&_th]:font-semibold [&_tr:hover_td]:bg-accent/50">
        {children}
      </table>
    </div>
  ),
  a: ({ href, children }) => {
    const external = href?.startsWith("http");
    return (
      <a href={href} {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}>
        {children}
      </a>
    );
  },
  img: ({ src, alt }) =>
    // eslint-disable-next-line @next/next/no-img-element
    typeof src === "string" ? <img src={src} alt={alt ?? ""} loading="lazy" className="mx-auto" /> : null,
  pre: ({ children }) => <pre className="not-prose my-4 overflow-x-auto rounded-xl border border-border bg-[#0b1020] p-4 text-sm">{children}</pre>,
};

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("article", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize, [rehypeHighlight, { detect: false, ignoreMissing: true }]]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
