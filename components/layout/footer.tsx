import Link from "next/link";
import { Mail } from "lucide-react";
import type { Profile } from "@/lib/types";
import { GithubIcon, LinkedinIcon } from "./icons";

export function Footer({ profile, footerText }: { profile: Profile; footerText: string | null }) {
  const email = profile.public_email || profile.email;
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-semibold">{profile.full_name}</p>
          <p className="text-sm text-muted-foreground">{footerText}</p>
        </div>
        <div className="flex items-center gap-4 text-muted-foreground">
          {profile.github_url && (
            <a href={profile.github_url} target="_blank" rel="noreferrer" aria-label="GitHub" className="hover:text-foreground">
              <GithubIcon className="h-5 w-5" />
            </a>
          )}
          {profile.linkedin_url && (
            <a href={profile.linkedin_url} target="_blank" rel="noreferrer" aria-label="LinkedIn" className="hover:text-foreground">
              <LinkedinIcon className="h-5 w-5" />
            </a>
          )}
          {email && (
            <a href={`mailto:${email}`} aria-label="Email" className="hover:text-foreground">
              <Mail className="h-5 w-5" />
            </a>
          )}
          <Link href="/admin/login" className="text-xs opacity-60 hover:opacity-100">
            Admin
          </Link>
        </div>
      </div>
      <p className="pb-8 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} {profile.full_name}</p>
    </footer>
  );
}
