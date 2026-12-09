import { Mail, MailOpen, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { AdminPageTitle } from "@/components/admin/page-title";
import { ActionButton } from "@/components/admin/action-button";
import { deleteMessage, setMessageRead } from "@/app/admin/actions/profile";
import { EmptyState } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import type { ContactMessage } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Messages" };

export default async function Page() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(200);
  const msgs = (data ?? []) as ContactMessage[];
  return (
    <>
      <AdminPageTitle title="Messages" description="Submissions from the contact form, stored in Supabase (no paid email service needed)." />
      {msgs.length === 0 ? (
        <EmptyState icon={<Mail className="h-6 w-6" />} title="No messages yet" />
      ) : (
        <ul className="space-y-3">
          {msgs.map((m) => (
            <li key={m.id} className={`glass rounded-2xl p-5 ${m.is_read ? "opacity-75" : ""}`}>
              <div className="flex flex-wrap items-start gap-3">
                <div className="mr-auto min-w-0">
                  <p className="font-medium">{m.subject || "(no subject)"} {!m.is_read && <Badge className="ml-2">new</Badge>}</p>
                  <p className="text-sm text-muted-foreground">
                    {m.name} · <a className="text-violet-500 hover:underline" href={`mailto:${m.email}?subject=${encodeURIComponent("Re: " + (m.subject ?? "your message"))}`}>{m.email}</a> · {formatDate(m.created_at, { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
                <ActionButton variant="ghost" size="icon" title={m.is_read ? "Mark unread" : "Mark read"} aria-label={m.is_read ? "Mark unread" : "Mark read"} action={setMessageRead.bind(null, m.id, !m.is_read)}>
                  {m.is_read ? <Mail /> : <MailOpen />}
                </ActionButton>
                <ActionButton variant="ghost" size="icon" aria-label="Delete" confirm="Delete this message?" action={deleteMessage.bind(null, m.id)}>
                  <Trash2 className="text-red-500" />
                </ActionButton>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm">{m.message}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
