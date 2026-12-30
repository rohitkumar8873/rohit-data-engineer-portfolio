import { RefinedTitle } from "@/components/ui/refined-title";

export function PageHeader({ title, description }: { title: string; description?: string }) {
  return (
    <header className="mx-auto max-w-6xl px-4 pb-12 pt-16 sm:px-6">
      <h1 className="text-5xl font-bold tracking-tight sm:text-7xl"><RefinedTitle text={title} /></h1>
      {description && <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{description}</p>}
    </header>
  );
}
