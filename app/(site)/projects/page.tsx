import type { Metadata } from "next";
import { FolderGit2 } from "lucide-react";
import { getCategories, getProjects } from "@/lib/data";
import { Batch } from "@/components/ui/batch";
import { PageHeader } from "@/components/layout/page-header";
import { FilterBar } from "@/components/layout/filter-bar";
import { ProjectCard } from "@/components/projects/project-card";
import { EmptyState, ErrorBanner } from "@/components/ui/misc";
import { RealtimeRefresh } from "@/components/layout/realtime-refresh";

export const metadata: Metadata = { title: "Projects", description: "Data engineering projects: Databricks, PySpark, SQL, Kafka and more." };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const { category, q } = await searchParams;
  const [projects, categories] = await Promise.all([getProjects({ category, q: q?.slice(0, 100) }), getCategories("project")]);
  return (
    <>
      <RealtimeRefresh tables={["projects"]} />
      <PageHeader eyebrow="// projects" title="Projects" description="Pipelines, lakehouses and applications — each one links to its source on GitHub." />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <FilterBar basePath="/projects" categories={categories.data} activeCategory={category} q={q} placeholder="Search projects by name, description or language…" />
        <ErrorBanner message={projects.error} className="mb-6" />
        {projects.data.length ? (
          <Batch className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {projects.data.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </Batch>
        ) : (
          <EmptyState icon={<FolderGit2 className="h-6 w-6" />} title="No projects found" description={q || category ? "Try a different search or category." : "Projects appear here once published from the admin dashboard."} />
        )}
      </div>
    </>
  );
}
