import { RefinedTitle } from "@/components/ui/refined-title";

export function PageHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <header className="mx-auto max-w-6xl px-4 pb-10 pt-14 sm:px-6">
      <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-cyan-600 dark:text-cyan-400">{eyebrow}</p>
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl"><RefinedTitle text={title} /></h1>
      {description && <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{description}</p>}
    </header>
  );
}
