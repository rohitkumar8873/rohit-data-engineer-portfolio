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
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
        <div className="absolute -top-40 left-1/2 h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-violet-600/15 blur-[120px]" />
        <div className="absolute top-60 -right-40 h-[400px] w-[500px] rounded-full bg-cyan-500/10 blur-[120px]" />
      </div>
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
