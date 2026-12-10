"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Award, ExternalLink, FolderKanban, LayoutDashboard, LogOut, Menu, Newspaper, NotebookPen, Settings, X, Inbox, Database, UserRound, BarChart3, MessageSquareText, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { logout } from "@/app/admin/actions/auth";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { GithubIcon } from "@/components/layout/icons";

const NAV: { href: string; label: string; icon: React.ElementType; editor?: boolean }[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, editor: true },
  { href: "/admin/analytics", label: "Visitors", icon: BarChart3 },
  { href: "/admin/profile", label: "Profile & Experience", icon: UserRound },
  { href: "/admin/projects", label: "Projects", icon: FolderKanban, editor: true },
  { href: "/admin/github", label: "GitHub Projects", icon: GithubIcon },
  { href: "/admin/notes", label: "Notes", icon: NotebookPen, editor: true },
  { href: "/admin/blogs", label: "Blogs", icon: Newspaper, editor: true },
  { href: "/admin/certifications", label: "Certifications", icon: Award },
  { href: "/admin/messages", label: "Messages", icon: Inbox },
  { href: "/admin/suggestions", label: "Suggestions", icon: MessageSquareText },
  { href: "/admin/team", label: "Team", icon: Users },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminSidebar({ email, unread, unreadSuggestions = 0, isSuperAdmin = true }: { email: string; unread: number; unreadSuggestions?: number; isSuperAdmin?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const nav = (
    <nav className="flex flex-1 flex-col gap-1 p-3" aria-label="Admin">
      {NAV.filter((n) => isSuperAdmin || n.editor).map((n) => {
        const active = pathname.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
              active ? "bg-gradient-to-r from-violet-600/20 to-cyan-500/10 text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <n.icon className="h-4 w-4" />
            <span className="flex-1">{n.label}</span>
            {n.href === "/admin/messages" && unread > 0 && <span className="rounded-full bg-violet-600 px-2 text-xs text-white">{unread}</span>}
            {n.href === "/admin/suggestions" && unreadSuggestions > 0 && <span className="rounded-full bg-violet-600 px-2 text-xs text-white">{unreadSuggestions}</span>}
          </Link>
        );
      })}
      <div className="mt-auto space-y-1 border-t border-border pt-3">
        <Link href="/" target="_blank" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
          <ExternalLink className="h-4 w-4" /> View live site
        </Link>
        <form action={logout}>
          <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </form>
        <p className="truncate px-3 pt-2 text-xs text-muted-foreground" title={email}>{email}</p>
        <p className="px-3 text-xs text-muted-foreground">{isSuperAdmin ? "Super admin" : "Editor"}</p>
      </div>
    </nav>
  );
  return (
    <>
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur lg:hidden">
        <span className="flex items-center gap-2 font-semibold"><Database className="h-4 w-4 text-violet-500" /> Admin</span>
        <div className="flex items-center">
          <ThemeToggle />
          <button aria-label="Toggle menu" onClick={() => setOpen((v) => !v)} className="p-2">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
      </div>
      {open && <div className="fixed inset-0 z-40 bg-background/95 pt-14 backdrop-blur lg:hidden">{nav}</div>}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-background/60 backdrop-blur lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <Link href="/admin/dashboard" className="flex items-center gap-2 font-semibold">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-violet-600 to-cyan-500 text-white"><Database className="h-4 w-4" /></span>
            Admin
          </Link>
          <ThemeToggle />
        </div>
        {nav}
      </aside>
    </>
  );
}
