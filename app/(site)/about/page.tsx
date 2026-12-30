import type { Metadata } from "next";
import { Briefcase, Compass, GraduationCap, Rocket, Target } from "lucide-react";
import { getExperiences, getProfile, getSkills } from "@/lib/data";
import { ExperienceTimeline } from "@/components/about/experience-timeline";
import { RefinedPhoto } from "@/components/home/refined-photo";
import { Batch } from "@/components/ui/batch";
import { PageHeader } from "@/components/layout/page-header";
import { Markdown } from "@/components/markdown/markdown";
import { ErrorBanner } from "@/components/ui/misc";
import { FadeIn } from "@/components/ui/motion";

export const metadata: Metadata = { title: "About" };

function Block({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <FadeIn>
      <section className="glass rounded-2xl p-6 sm:p-8">
        <h2 className="mb-4 flex items-center gap-3 text-xl font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-violet-500/10 text-violet-500">
            <Icon className="h-5 w-5" />
          </span>
          {title}
        </h2>
        {children}
      </section>
    </FadeIn>
  );
}

export default async function AboutPage() {
  const [{ data: p, error }, { data: skills }, { data: experiences }] = await Promise.all([getProfile(), getSkills(), getExperiences()]);
  const groups = skills.reduce<Record<string, string[]>>((acc, s) => {
    (acc[s.group_name] ??= []).push(s.name);
    return acc;
  }, {});

  return (
    <>
      <PageHeader eyebrow="// about" title={`About ${p.full_name}`} description={p.headline ?? undefined} />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-[1fr_2fr]">
        <aside className="space-y-6">
          <div className="glass rounded-2xl p-6 text-center">
            {p.avatar_url ? (
              <RefinedPhoto src={p.avatar_url} name={p.full_name} className="mx-auto h-40 w-40 lg:h-40 lg:w-40" />
            ) : (
              <div className="mx-auto grid h-40 w-40 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-cyan-500 text-5xl font-bold text-white">
                {p.full_name
                  .split(" ")
                  .map((x) => x[0])
                  .join("")
                  .slice(0, 2)}
              </div>
            )}
            <p className="mt-4 text-lg font-semibold">{p.full_name}</p>
            {p.company && <p className="text-sm text-muted-foreground">{p.company}</p>}
            {p.location && <p className="text-sm text-muted-foreground">{p.location}</p>}
          </div>
          {p.interests.length > 0 && (
            <div className="glass rounded-2xl p-6">
              <p className="mb-3 text-sm font-semibold">Technical interests</p>
              <Batch className="flex flex-wrap gap-2">
                {p.interests.map((i) => (
                  <span key={i} className="rounded-full bg-secondary px-3 py-1 text-xs">
                    {i}
                  </span>
                ))}
              </Batch>
            </div>
          )}
          {Object.keys(groups).length > 0 && (
            <div className="glass rounded-2xl p-6">
              <p className="mb-3 text-sm font-semibold">Skills</p>
              <dl className="space-y-3">
                {Object.entries(groups).map(([g, names]) => (
                  <div key={g}>
                    <dt className="font-mono text-xs text-muted-foreground">{g}</dt>
                    <dd className="text-sm">{names.join(" · ")}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </aside>
        <div className="space-y-6">
          <ErrorBanner message={error} />
          <Block icon={Compass} title="Introduction">
            <Markdown>{p.about || p.intro || ""}</Markdown>
          </Block>
          <Block icon={GraduationCap} title="Education">
            <p className="font-medium">{p.education}</p>
            {p.university && <p className="text-muted-foreground">{p.university}</p>}
          </Block>
          <Block icon={Briefcase} title="Experience">
            {experiences.length > 0 ? (
              <ExperienceTimeline items={experiences} />
            ) : p.work_experience ? (
              <Markdown>{p.work_experience}</Markdown>
            ) : (
              <p className="text-muted-foreground">{p.company}</p>
            )}
          </Block>
          {p.career_journey && (
            <Block icon={Rocket} title="Career journey">
              <Markdown>{p.career_journey}</Markdown>
            </Block>
          )}
          {p.goals && (
            <Block icon={Target} title="Professional goals">
              <Markdown>{p.goals}</Markdown>
            </Block>
          )}
        </div>
      </div>
    </>
  );
}
