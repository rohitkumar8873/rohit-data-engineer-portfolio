import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, ArrowUpRight, Download, FolderGit2, Mail } from "lucide-react";
import { getCounts, getNotes, getPosts, getProfile, getProjects, getSettings, getSkills } from "@/lib/data";
import { Typing } from "@/components/home/typing";
import { DataWordmark } from "@/components/home/data-wordmark";
import { RefinedPhoto } from "@/components/home/refined-photo";
import { QueryReveal } from "@/components/home/query-reveal";
import { CountUp } from "@/components/home/count-up";
import { Pipeline } from "@/components/home/pipeline";
import { GithubStatsSection } from "@/components/home/github-stats";
import { ProjectCard } from "@/components/projects/project-card";
import { NoteCard } from "@/components/notes/note-card";
import { PostCard } from "@/components/blogs/post-card";
import { buttonVariants } from "@/components/ui/button";
import { ErrorBanner, SectionHeading, Skeleton } from "@/components/ui/misc";
import { Batch } from "@/components/ui/batch";
import { FadeIn } from "@/components/ui/motion";
import { GithubIcon, LinkedinIcon } from "@/components/layout/icons";
import { RealtimeRefresh } from "@/components/layout/realtime-refresh";

export default async function HomePage() {
  const [settings, profile, projects, notes, posts, skills, counts] = await Promise.all([
    getSettings(),
    getProfile(),
    getProjects({ limit: 6 }),
    getNotes({ limit: 6 }),
    getPosts({ limit: 3 }),
    getSkills(),
    getCounts(),
  ]);
  const p = profile.data;
  const s = settings.data;
  const error = settings.error ?? profile.error ?? projects.error;
  const featured = projects.data.filter((x) => x.is_featured);
  const showProjects = (featured.length ? featured : projects.data).slice(0, 6);
  // "Hi, I'm Rohit Kumar." -> "Hi, I'm": the name itself is the large wordmark below it.
  const greeting = s.hero_greeting.split(p.full_name)[0].trim();
  const email = p.public_email || p.email;

  return (
    <>
      <RealtimeRefresh tables={["projects", "notes", "blog_posts"]} />
      {/* HERO */}
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-12 sm:px-6 md:pt-20">
        <h1 className="sr-only">{s.hero_greeting}</h1>
        {error && <ErrorBanner message={error} className="mb-6" />}
        {greeting && <p aria-hidden className="mb-3 text-2xl font-medium sm:text-3xl">{greeting}</p>}
        <DataWordmark name={p.full_name} photo={p.avatar_url ? <RefinedPhoto src={p.avatar_url} name={p.full_name} /> : null} />
        <div className="mt-10 grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:items-end">
          <FadeIn>
            <p className="max-w-2xl text-2xl font-medium leading-snug tracking-tight sm:text-3xl">{s.hero_tagline}</p>
            <p className="mt-5 min-h-12 text-base text-muted-foreground sm:min-h-6">
              Currently building <Typing phrases={s.typing_phrases} />
            </p>
          </FadeIn>
          <FadeIn delay={0.1}>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link href="/projects" className={buttonVariants({ size: "lg" })}>
                <FolderGit2 /> Explore Projects
              </Link>
              <Link href="/contact" className={buttonVariants({ variant: "outline", size: "lg" })}>
                <Mail /> Contact Me
              </Link>
              {p.resume_url && (
                <a href={p.resume_url} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "lg" })}>
                  <Download /> Download Resume
                </a>
              )}
            </div>
            <div className="mt-5 flex items-center gap-5 text-sm text-muted-foreground lg:justify-end">
              {p.github_url && (
                <a href={p.github_url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-foreground">
                  <GithubIcon /> GitHub
                </a>
              )}
              {p.linkedin_url && (
                <a href={p.linkedin_url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-foreground">
                  <LinkedinIcon /> LinkedIn
                </a>
              )}
              {email && (
                <a href={`mailto:${email}`} className="flex items-center gap-1.5 hover:text-foreground">
                  <Mail className="h-4 w-4" /> Email
                </a>
              )}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* OVERVIEW: pipeline, role, counts and skills in one grid */}
      <section aria-label="Overview" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-4 lg:grid-cols-[1fr_1.35fr]">
          <Pipeline />
          <Batch className="grid grid-cols-3 gap-3 sm:gap-4 lg:grid-rows-[auto_1fr_auto]">
            <div className="col-span-3 rounded-3xl bg-cyan-300 p-6 text-[#14151d] sm:p-8">
              <p className="text-2xl font-bold tracking-tight sm:text-3xl">{p.company ? `Data Engineer @ ${p.company}` : "Data Engineer"}</p>
              {p.headline && <p className="mt-3 text-sm sm:text-base">{p.headline}</p>}
            </div>
            {[
              { label: "Projects", value: counts.data.projects, href: "/projects", tone: "bg-violet-600 text-white" },
              { label: "Technical notes", value: counts.data.notes, href: "/notes", tone: "bg-[#f4bd3a] text-[#14151d]" },
              { label: "Blog posts", value: counts.data.posts, href: "/blogs", tone: "bg-foreground text-background" },
            ].map((c) => (
              <Link key={c.label} href={c.href} className={`group flex min-h-36 flex-col justify-between rounded-3xl p-4 sm:p-6 ${c.tone}`}>
                <ArrowUpRight aria-hidden className="h-5 w-5 self-end transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                <span>
                  <span className="block font-pixel text-5xl leading-none sm:text-7xl"><CountUp value={c.value} /></span>
                  <span className="mt-2 block text-xs sm:text-sm">{c.label}</span>
                </span>
              </Link>
            ))}
            {skills.data.length > 0 && (
              <div className="glass col-span-3 rounded-3xl p-6">
                <h2 className="mb-4 font-semibold">Technologies I work with</h2>
                <div className="flex flex-wrap gap-2">
                  {skills.data.map((sk) => (
                    <span key={sk.id} className="rounded-full bg-secondary px-3.5 py-1.5 text-sm">
                      {sk.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Batch>
        </div>
      </section>

      {/* PROJECTS */}
      <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <SectionHeading title={featured.length ? "Featured projects" : "Projects"} description="Synced from GitHub and curated from the admin dashboard." />
          <Link href="/projects" className="mb-10 hidden items-center gap-1 text-sm text-violet-500 hover:underline sm:flex">
            All projects <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {showProjects.length ? (
          <QueryReveal query="SELECT * FROM projects;">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {showProjects.map((pr) => (
                <ProjectCard key={pr.id} project={pr} />
              ))}
            </div>
          </QueryReveal>
        ) : (
          <p className="text-sm text-muted-foreground">Projects will appear here once they are published from the admin dashboard.</p>
        )}
      </section>

      {/* GITHUB STATS */}
      {s.show_github_stats && (
        <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-6">
          <SectionHeading title="Live GitHub activity" description={`Fetched from the public GitHub API for @${s.github_username}.`} />
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <GithubStatsSection username={s.github_username} />
          </Suspense>
        </section>
      )}

      {/* NOTES */}
      {notes.data.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-6">
          <div className="flex items-end justify-between gap-4">
            <SectionHeading title="Latest technical notes" />
            <Link href="/notes" className="mb-10 hidden items-center gap-1 text-sm text-violet-500 hover:underline sm:flex">
              All notes <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <QueryReveal query="SELECT * FROM notes;">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {notes.data.map((n) => (
                <NoteCard key={n.id} note={n} />
              ))}
            </div>
          </QueryReveal>
        </section>
      )}

      {/* BLOG */}
      {posts.data.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-6">
          <div className="flex items-end justify-between gap-4">
            <SectionHeading title="From the blog" />
            <Link href="/blogs" className="mb-10 hidden items-center gap-1 text-sm text-violet-500 hover:underline sm:flex">
              All posts <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <QueryReveal query="SELECT * FROM blog_posts;">
            <div className="grid gap-5 md:grid-cols-3">
              {posts.data.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          </QueryReveal>
        </section>
      )}
    </>
  );
}
