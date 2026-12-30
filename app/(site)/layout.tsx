import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { VisitTracker } from "@/components/layout/visit-tracker";
import { getProfile, getSettings } from "@/lib/data";

// Pages are cached at Vercel's edge and rebuilt in the background at most
// every 5 minutes. Admin saves call revalidatePath(), so edits still show
// up immediately.
export const revalidate = 300;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [{ data: profile }, { data: settings }] = await Promise.all([getProfile(), getSettings()]);
  return (
    <div className="relative flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded focus:bg-background focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Navbar name={profile.full_name} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer profile={profile} footerText={settings.footer_text} />
      <VisitTracker />
    </div>
  );
}
