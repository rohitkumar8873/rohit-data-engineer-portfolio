import Link from "next/link";
import { Clock, Pin } from "lucide-react";
import type { Note } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { excerpt, formatDate } from "@/lib/utils";

export function NoteCard({ note }: { note: Note }) {
  return (
    <article className="glass card-hover group relative flex h-full flex-col rounded-2xl p-5">
      <div className="mb-3 flex items-center gap-2">
        {note.category && (
          <Badge style={note.category.color ? { borderColor: `${note.category.color}55`, color: note.category.color, background: `${note.category.color}14` } : undefined}>
            {note.category.name}
          </Badge>
        )}
        {note.folder && (
          <Badge variant="outline">
            {note.folder.name}
            {note.chapter_number != null ? ` · Ch. ${note.chapter_number}` : ""}
          </Badge>
        )}
        {note.is_pinned && (
          <Badge variant="warning">
            <Pin className="h-3 w-3" /> Pinned
          </Badge>
        )}
      </div>
      <h3 className="font-semibold leading-snug tracking-tight">
        <Link href={`/notes/${note.slug}`} className="after:absolute after:inset-0">
          {note.title}
        </Link>
      </h3>
      <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted-foreground">{note.summary || excerpt(note.content ?? "", 160)}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" /> {note.reading_time} min
        </span>
        {note.published_at && <span>· {formatDate(note.published_at)}</span>}
        {note.tags?.slice(0, 3).map((t) => (
          <span key={t.id} className="font-mono">
            #{t.slug}
          </span>
        ))}
      </div>
    </article>
  );
}
