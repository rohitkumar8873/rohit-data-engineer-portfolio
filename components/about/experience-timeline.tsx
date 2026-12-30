import { Briefcase, MapPin } from "lucide-react";
import { TimelineFlow } from "@/components/about/timeline-flow";
import { Markdown } from "@/components/markdown/markdown";
import type { Experience } from "@/lib/types";
import { experienceRange } from "@/lib/utils/experience";

/** LinkedIn-style experience list: logo, title, company · type, dates · duration, location, description, skills. */
export function ExperienceTimeline({ items }: { items: Experience[] }) {
  return (
    <TimelineFlow>
      {items.map((x) => (
        <li key={x.id} data-stop className="relative">
          <span className="absolute -left-[3.05rem] top-0 grid h-10 w-10 place-items-center overflow-hidden rounded-lg border border-border bg-background">
            {x.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={x.logo_url} alt="" className="h-full w-full object-contain" loading="lazy" />
            ) : (
              <Briefcase className="h-4 w-4 text-violet-500" />
            )}
          </span>
          <h3 className="font-semibold leading-tight">{x.title}</h3>
          <p className="text-sm">
            {x.company_url ? (
              <a href={x.company_url} target="_blank" rel="noreferrer" className="hover:underline">{x.company}</a>
            ) : (
              x.company
            )}
            {x.employment_type && <span className="text-muted-foreground"> · {x.employment_type}</span>}
          </p>
          <p className="text-xs text-muted-foreground">{experienceRange(x)}</p>
          {(x.location || x.location_type) && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3" /> {[x.location, x.location_type].filter(Boolean).join(" · ")}
            </p>
          )}
          {x.description && <div className="mt-3 text-sm"><Markdown>{x.description}</Markdown></div>}
          {x.skills.length > 0 && (
            <p className="mt-3 flex flex-wrap gap-1.5">
              {x.skills.map((s) => <span key={s} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">{s}</span>)}
            </p>
          )}
        </li>
      ))}
    </TimelineFlow>
  );
}
