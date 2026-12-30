import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { getProfile } from "@/lib/data";
import { Batch } from "@/components/ui/batch";
import { PageHeader } from "@/components/layout/page-header";
import { ContactForm } from "@/components/layout/contact-form";
import { GithubIcon, LinkedinIcon } from "@/components/layout/icons";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const { data: p } = await getProfile();
  const email = p.public_email || p.email;
  return (
    <>
      <PageHeader eyebrow="// contact" title="Let's talk data" description="Questions about a project, a role, or data engineering in general? Send a message." />
      <Batch className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div className="glass rounded-2xl p-6 sm:p-8">
          <ContactForm />
        </div>
        <aside className="space-y-4">
          {email && (
            <a href={`mailto:${email}`} className={buttonVariants({ size: "lg", className: "w-full" })}>
              <Mail /> Email me
            </a>
          )}
          <div className="glass space-y-3 rounded-2xl p-5 text-sm">
            {email && (
              <a href={`mailto:${email}`} className="flex items-center gap-3 break-all text-muted-foreground hover:text-foreground">
                <Mail className="h-4 w-4 shrink-0" /> {email}
              </a>
            )}
            {p.github_url && (
              <a href={p.github_url} target="_blank" rel="noreferrer" className="flex items-center gap-3 text-muted-foreground hover:text-foreground">
                <GithubIcon /> {p.github_url.replace(/^https?:\/\//, "")}
              </a>
            )}
            {p.linkedin_url && (
              <a href={p.linkedin_url} target="_blank" rel="noreferrer" className="flex items-center gap-3 text-muted-foreground hover:text-foreground">
                <LinkedinIcon /> LinkedIn
              </a>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Messages are stored securely and only visible to me in the admin dashboard.</p>
        </aside>
      </Batch>
    </>
  );
}
