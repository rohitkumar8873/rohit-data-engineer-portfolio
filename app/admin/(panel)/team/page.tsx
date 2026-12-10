import { ShieldCheck, Trash2, UserPen } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { AdminPageTitle } from "@/components/admin/page-title";
import { ActionButton } from "@/components/admin/action-button";
import { AddEditorForm } from "@/components/admin/team-form";
import { removeEditor } from "@/app/admin/actions/team";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Team" };

type Member = { email: string; role: "admin" | "editor"; display_name: string | null; has_account: boolean };

export default async function TeamPage() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc("list_team");
  const members = (data ?? []) as Member[];
  return (
    <>
      <AdminPageTitle title="Team" description="You are the super admin. Editors can create, edit and publish only their own notes, blog posts and projects." />
      {error && <p className="mb-4 text-sm text-red-500">Team list unavailable: run the latest SQL migration (20261210000007).</p>}

      <section className="glass mb-6 rounded-2xl p-6">
        <h2 className="mb-4 font-semibold">Members</h2>
        <ul className="divide-y divide-border">
          {members.map((m) => (
            <li key={m.email} className="flex flex-wrap items-center gap-3 py-3">
              <span className={`grid h-9 w-9 place-items-center rounded-lg ${m.role === "admin" ? "bg-violet-500/10 text-violet-500" : "bg-cyan-500/10 text-cyan-500"}`}>
                {m.role === "admin" ? <ShieldCheck className="h-4 w-4" /> : <UserPen className="h-4 w-4" />}
              </span>
              <div className="mr-auto min-w-0">
                <p className="font-medium">{m.display_name ?? m.email} <Badge variant={m.role === "admin" ? "default" : "cyan"} className="ml-1">{m.role === "admin" ? "Super admin" : "Editor"}</Badge></p>
                <p className="text-xs text-muted-foreground">
                  {m.email} · {m.has_account ? "account active" : "waiting: create the login in Supabase (step 2 below)"}
                </p>
              </div>
              {m.role === "editor" && (
                <ActionButton variant="ghost" size="sm" aria-label={`Remove ${m.email}`} confirm={`Remove editor access for ${m.email}? Their notes, posts and projects stay on the site.`} action={removeEditor.bind(null, m.email)}>
                  <Trash2 className="text-red-500" /> Remove
                </ActionButton>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="glass rounded-2xl p-6">
        <h2 className="font-semibold">Add an editor</h2>
        <ol className="mb-5 mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Enter their email and name below and click <strong>Add editor</strong>.</li>
          <li>In Supabase → Authentication → Users → <strong>Add user → Create new user</strong>, enter the same email and a password, tick <strong>Auto Confirm User</strong>. (Skip this if they already have a login.)</li>
          <li>Send them the login page link and their password privately. They can change it with “Forgot password?”.</li>
        </ol>
        <AddEditorForm />
        <div className="mt-6 rounded-xl border border-border p-4 text-sm">
          <p className="mb-2 font-medium">What editors can and can&apos;t do</p>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>Can: create folders, write notes as chapters, write blog posts and projects, upload their images, edit and publish their own items.</li>
            <li>Can&apos;t: delete anything, pin or feature items, see other people&apos;s drafts, or open Settings, Profile, Team, Messages, Suggestions, Visitors, Certifications or GitHub sync.</li>
          </ul>
        </div>
      </section>
    </>
  );
}
