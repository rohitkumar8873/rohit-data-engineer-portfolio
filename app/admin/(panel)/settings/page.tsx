import { requireAdmin } from "@/lib/auth";
import { AdminPageTitle } from "@/components/admin/page-title";
import { CategoriesManager, ProfileForm, SiteSettingsForm, SkillsManager } from "@/components/admin/settings-forms";
import { DEFAULT_SETTINGS } from "@/lib/data";
import type { Category, Profile, SiteSettings, Skill } from "@/lib/types";

export const metadata = { title: "Settings" };

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="glass scroll-mt-20 rounded-2xl p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="mb-5 mt-1 text-sm text-muted-foreground">{description}</p>}
      {children}
    </section>
  );
}

export default async function SettingsPage() {
  const { supabase, user } = await requireAdmin();
  const [profile, settings, skills, categories] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("site_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("skills").select("*").order("group_name").order("sort_order"),
    supabase.from("categories").select("*").order("kind").order("sort_order").order("name"),
  ]);
  return (
    <>
      <AdminPageTitle title="Settings" description="Profile, site content, skills and categories. Changes appear on the live site as soon as you save." />
      <nav className="mb-6 flex flex-wrap gap-3 text-sm text-violet-500">
        <a href="#profile">Profile</a><a href="#site">Site</a><a href="#skills">Skills</a><a href="#categories">Categories</a><a href="#account">Account</a>
      </nav>
      <div className="space-y-6">
        <Section id="profile" title="Profile" description="Name, introduction, about section, social links, resume and profile image.">
          <ProfileForm profile={profile.data as Profile} />
        </Section>
        <Section id="site" title="Site content">
          <SiteSettingsForm settings={(settings.data as SiteSettings) ?? DEFAULT_SETTINGS} />
        </Section>
        <Section id="skills" title="Technical skills">
          <SkillsManager skills={(skills.data ?? []) as Skill[]} />
        </Section>
        <Section id="categories" title="Categories" description="Used to group notes, blog posts and projects.">
          <CategoriesManager categories={(categories.data ?? []) as Category[]} />
        </Section>
        <Section id="account" title="Account security">
          <p className="text-sm text-muted-foreground">
            Signed in as <strong>{user.email}</strong>. To change your password, sign out and use <em>Forgot password</em> — a secure reset link is emailed to you.
          </p>
        </Section>
      </div>
    </>
  );
}
