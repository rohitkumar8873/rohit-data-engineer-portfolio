import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Download, FolderGit2, Mail } from "lucide-react";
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
      <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 md:pt-14">
        <h1 className="sr-only">{s.hero_greeting}</h1>
        {greeting && <p aria-hidden className="mb-3 text-xl font-medium text-muted-foreground sm:text-2xl">{greeting}</p>}
        <DataWordmark name={p.full_name} photo={p.avatar_url ? <RefinedPhoto src={p.avatar_url} name={p.full_name} /> : null} />
      </section>
      <section className="mx-auto grid max-w-6xl items-start gap-12 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[1.25fr_1fr]">
        <div>
          {error && <ErrorBanner message={error} className="mb-6" />}
          <FadeIn>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-background/50 px-3 py-1 font-mono text-xs text-muted-foreground backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {p.company ? `Data Engineer @ ${p.company}` : "Data Engineer"}
            </p>
          </FadeIn>
          <FadeIn delay={0.1}>
            <p className="max-w-xl text-lg text-muted-foreground">{s.hero_tagline}</p>
            <p className="mt-4 text-base">
              Currently building <Typing phrases={s.typing_phrases} />
            </p>
            {p.headline && <p className="mt-4 font-mono text-xs text-muted-foreground">{p.headline}</p>}
          </FadeIn>
          <FadeIn delay={0.15}>
            <div className="mt-8 flex flex-wrap gap-3">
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
            <div className="mt-6 flex items-center gap-4 text-sm text-muted-foreground">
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
        <FadeIn delay={0.2}>
          <Pipeline />
        </FadeIn>
      </section>

      {/* QUICK COUNTS */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Projects", value: counts.data.projects, href: "/projects" },
            { label: "Technical notes", value: counts.data.notes, href: "/notes" },
            { label: "Blog posts", value: counts.data.posts, href: "/blogs" },
          ].map((c) => (
            <Link key={c.label} href={c.href} className="glass card-hover rounded-2xl p-5 text-center">
              <p className="text-3xl font-bold tabular-nums text-gradient"><CountUp value={c.value} /></p>
              <p className="text-xs text-muted-foreground sm:text-sm">{c.label}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* SKILLS */}
      {skills.data.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-6">
          <SectionHeading eyebrow="// toolkit" title="Technologies I work with" />
          <QueryReveal query="SELECT name FROM skills;">
            <div className="flex flex-wrap gap-2">
              {skills.data.map((sk) => (
                <span key={sk.id} className="glass rounded-full px-4 py-2 text-sm">
                  {sk.name}
                </span>
              ))}
            </div>
          </QueryReveal>
        </section>
      )}

      {/* PROJECTS */}
      <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <SectionHeading eyebrow="// projects" title={featured.length ? "Featured projects" : "Projects"} description="Synced from GitHub and curated from the admin dashboard." />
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
          <SectionHeading eyebrow="// github" title="Live GitHub activity" description={`Fetched from the public GitHub API for @${s.github_username}.`} />
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <GithubStatsSection username={s.github_username} />
          </Suspense>
        </section>
      )}

      {/* NOTES */}
      {notes.data.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-6">
          <div className="flex items-end justify-between gap-4">
            <SectionHeading eyebrow="// knowledge base" title="Latest technical notes" />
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
            <SectionHeading eyebrow="// blog" title="From the blog" />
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
