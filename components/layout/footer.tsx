import Link from "next/link";
import { Mail } from "lucide-react";
import type { Profile } from "@/lib/types";
import { GithubIcon, LinkedinIcon } from "./icons";

export function Footer({ profile, footerText }: { profile: Profile; footerText: string | null }) {
  const email = profile.public_email || profile.email;
  return (
    <footer className="mt-28 overflow-hidden bg-violet-600 text-white">
      <div className="mx-auto max-w-6xl px-4 pt-16 sm:px-6">
        <p className="max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">Let&apos;s talk data</p>
        <Link href="/contact" className="mt-8 inline-flex h-12 items-center rounded-full bg-white px-6 font-medium text-[#14151d] hover:bg-cyan-300">
          Contact me
        </Link>
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 pb-8 pt-16 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-semibold">{profile.full_name}</p>
          <p className="text-sm text-white/80">{footerText}</p>
        </div>
        <div className="flex items-center gap-4 text-white">
          {profile.github_url && (
            <a href={profile.github_url} target="_blank" rel="noreferrer" aria-label="GitHub" className="hover:text-cyan-300">
              <GithubIcon className="h-5 w-5" />
            </a>
          )}
          {profile.linkedin_url && (
            <a href={profile.linkedin_url} target="_blank" rel="noreferrer" aria-label="LinkedIn" className="hover:text-cyan-300">
              <LinkedinIcon className="h-5 w-5" />
            </a>
          )}
          {email && (
            <a href={`mailto:${email}`} aria-label="Email" className="hover:text-cyan-300">
              <Mail className="h-5 w-5" />
            </a>
          )}
          <Link href="/admin/login" className="text-xs text-white/80 hover:text-white">
            Admin
          </Link>
        </div>
      </div>
      <p className="pb-8 text-center text-xs text-white/80">© {new Date().getFullYear()} {profile.full_name}</p>
    </footer>
  );
}
