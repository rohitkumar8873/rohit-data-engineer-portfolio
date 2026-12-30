import Link from "next/link";
import { Clock } from "lucide-react";
import type { BlogPost } from "@/lib/types";
import { CellPattern } from "@/components/ui/cell-pattern";
import { Badge } from "@/components/ui/badge";
import { excerpt, formatDate } from "@/lib/utils";

export function PostCard({ post, large = false }: { post: BlogPost; large?: boolean }) {
  return (
    <article className={`glass card-hover group relative flex h-full flex-col overflow-hidden rounded-2xl ${large ? "md:flex-row" : ""}`}>
      {post.cover_image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.cover_image} alt="" className={`object-cover ${large ? "h-56 md:h-auto md:w-1/2" : "h-44 w-full"}`} loading="lazy" />
      ) : (
        <CellPattern seed={post.slug} className={large ? "h-48 w-full md:h-auto md:w-1/2" : "h-36 w-full"} />
      )}
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center gap-2">
          {post.category && <Badge variant="cyan">{post.category.name}</Badge>}
          {post.is_featured && <Badge variant="warning">Featured</Badge>}
        </div>
        <h3 className={`font-semibold tracking-tight ${large ? "text-2xl" : "text-lg"}`}>
          <Link href={`/blogs/${post.slug}`} className="after:absolute after:inset-0">
            {post.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted-foreground">{post.excerpt || excerpt(post.content ?? "", 180)}</p>
        <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> {post.reading_time} min read
          </span>
          {post.published_at && <span>{formatDate(post.published_at)}</span>}
        </div>
      </div>
    </article>
  );
}
