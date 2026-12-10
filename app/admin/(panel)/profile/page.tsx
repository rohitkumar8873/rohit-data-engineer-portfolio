import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { AdminPageTitle } from "@/components/admin/page-title";
import { PhotoCard, ResumeCard } from "@/components/admin/profile-media";
import { ExperienceManager } from "@/components/admin/experience-manager";
import type { Experience, Profile } from "@/lib/types";

export const metadata = { title: "Profile, resume & experience" };

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="glass scroll-mt-20 rounded-2xl p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="mb-5 mt-1 text-sm text-muted-foreground">{description}</p>}
      {children}
    </section>
  );
}

export default async function ProfilePage() {
  const { supabase, user } = await requireAdmin();
  const [{ data: profile }, { data: experiences }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("experiences").select("*").order("is_current", { ascending: false }).order("start_date", { ascending: false }).order("sort_order"),
  ]);
  const p = profile as Profile;
  return (
    <>
      <AdminPageTitle title="Profile, resume & experience" description="Changes here go live on the site as soon as you save. No redeploy needed." />
      <nav className="mb-6 flex flex-wrap gap-3 text-sm text-violet-500">
        <a href="#photo">Profile photo</a><a href="#resume">Resume</a><a href="#experience">Experience</a>
        <Link href="/admin/settings#profile">Name, bio and links →</Link>
      </nav>
      <div className="space-y-6">
        <Section id="photo" title="Profile photo">
          <PhotoCard url={p.avatar_url} name={p.full_name} />
        </Section>
        <Section id="resume" title="Resume" description="Powers the “Download Resume” button on the home page.">
          <ResumeCard url={p.resume_url} filename={p.resume_filename} updatedAt={p.resume_updated_at} />
        </Section>
        <Section id="experience" title="Experience" description="Your roles, shown as a LinkedIn-style timeline on the About page. Newest first; current roles on top.">
          <ExperienceManager items={(experiences ?? []) as Experience[]} />
        </Section>
      </div>
    </>
  );
}
