import Link from "next/link";
import { ArrowUpRight, GitFork, Star } from "lucide-react";
import type { Project } from "@/lib/types";
import { CellPattern } from "@/components/ui/cell-pattern";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { GithubIcon } from "@/components/layout/icons";

export function ProjectCard({ project }: { project: Project }) {
  const updated = project.github_pushed_at ?? project.updated_at;
  return (
    <article className="glass card-hover group relative flex h-full flex-col overflow-hidden rounded-2xl p-6 pt-0">
      <CellPattern seed={project.slug} rows={4} className="-mx-6 mb-5 h-24 w-[calc(100%+3rem)] max-w-none" />
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {project.category && <Badge>{project.category.name}</Badge>}
          {project.is_featured && <Badge variant="warning">Featured</Badge>}
        </div>
        {project.github_url && (
          <a href={project.github_url} target="_blank" rel="noreferrer" aria-label={`${project.title} on GitHub`} className="relative z-10 text-muted-foreground hover:text-foreground">
            <GithubIcon className="h-5 w-5" />
          </a>
        )}
      </div>
      <h3 className="text-xl font-semibold tracking-tight">
        <Link href={`/projects/${project.slug}`} className="after:absolute after:inset-0">
          {project.title}
        </Link>
      </h3>
      <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted-foreground">{project.description || "No description yet."}</p>
      {project.tech_stack?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {project.tech_stack.slice(0, 5).map((t) => (
            <span key={t} className="rounded-md bg-secondary px-2 py-0.5 font-mono text-[11px] text-secondary-foreground">
              {t}
            </span>
          ))}
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-3 whitespace-nowrap">
          {project.language && (
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-cyan-400" />
              {project.language}
            </span>
          )}
          {project.source === "github" && (
            <>
              <span className="flex items-center gap-1" title="Stars">
                <Star className="h-3.5 w-3.5" /> {project.stars}
              </span>
              <span className="flex items-center gap-1" title="Forks">
                <GitFork className="h-3.5 w-3.5" /> {project.forks}
              </span>
            </>
          )}
        </div>
        <span className="ml-auto flex items-center gap-1 whitespace-nowrap">
          {updated && `Updated ${formatDate(updated)}`}
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </div>
    </article>
  );
}
