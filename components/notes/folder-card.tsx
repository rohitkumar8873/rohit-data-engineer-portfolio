import Link from "next/link";
import { BookOpen, Clock, FolderOpen } from "lucide-react";
import type { FolderSummary } from "@/lib/data";

export function FolderCard({ folder }: { folder: FolderSummary }) {
  return (
    <article className="glass card-hover group relative flex h-full flex-col rounded-2xl p-5" data-testid="folder-card">
      <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-violet-600/20 to-cyan-500/20 text-violet-500">
        <FolderOpen className="h-5 w-5" />
      </span>
      <h3 className="text-lg font-semibold tracking-tight">
        <Link href={`/notes/folders/${folder.slug}`} className="after:absolute after:inset-0">
          {folder.name}
        </Link>
      </h3>
      {folder.description && <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted-foreground">{folder.description}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><BookOpen className="h-3.5 w-3.5" /> {folder.chapters} chapter{folder.chapters === 1 ? "" : "s"}</span>
        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {folder.reading_time} min</span>
      </div>
    </article>
  );
}
