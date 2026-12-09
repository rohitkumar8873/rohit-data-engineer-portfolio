import Link from "next/link";
import { Search } from "lucide-react";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Server-rendered search + category filter using plain GET forms (works without JS). */
export function FilterBar({
  basePath,
  categories,
  activeCategory,
  q,
  placeholder,
  extra,
}: {
  basePath: string;
  categories: Pick<Category, "id" | "name" | "slug">[];
  activeCategory?: string;
  q?: string;
  placeholder: string;
  extra?: Record<string, string | undefined>;
}) {
  const href = (cat?: string) => {
    const sp = new URLSearchParams();
    if (cat) sp.set("category", cat);
    if (q) sp.set("q", q);
    const s = sp.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  return (
    <div className="mb-10 space-y-4">
      <form action={basePath} method="get" role="search" className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={placeholder}
          aria-label={placeholder}
          maxLength={100}
          className="glass h-12 w-full rounded-xl pl-11 pr-4 text-sm outline-none focus:ring-2 focus:ring-violet-500"
        />
        {activeCategory && <input type="hidden" name="category" value={activeCategory} />}
        {extra && Object.entries(extra).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      </form>
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Link href={href()} className={cn("rounded-full border px-3 py-1.5 text-xs transition-colors", !activeCategory ? "border-violet-500 bg-violet-500/15 text-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
            All
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={href(c.slug)}
              className={cn("rounded-full border px-3 py-1.5 text-xs transition-colors", activeCategory === c.slug ? "border-violet-500 bg-violet-500/15 text-foreground" : "border-border text-muted-foreground hover:text-foreground")}
            >
              {c.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
