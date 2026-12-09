import { Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { AdminPageTitle } from "@/components/admin/page-title";
import { CertEditToggle, CertForm } from "@/components/admin/cert-form";
import { ActionButton } from "@/components/admin/action-button";
import { deleteCertification } from "@/app/admin/actions/profile";
import { Badge } from "@/components/ui/badge";
import type { Certification } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Certifications" };

export default async function Page() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("certifications").select("*").order("sort_order").order("created_at");
  const certs = (data ?? []) as Certification[];
  return (
    <>
      <AdminPageTitle title="Certifications" description="Unpublished certificates are hidden from the public site. Fill in the real date and credential ID before publishing." />
      <div className="space-y-4">
        {certs.map((c) => (
          <div key={c.id} className="glass rounded-2xl p-5">
            <div className="flex flex-wrap items-start gap-3">
              <div className="mr-auto">
                <p className="font-medium">{c.name}</p>
                <p className="text-sm text-muted-foreground">{c.issuer}{c.issue_date ? ` · ${formatDate(c.issue_date)}` : ""}{c.credential_id ? ` · ID ${c.credential_id}` : ""}</p>
                <div className="mt-2 flex gap-2">
                  <Badge variant={c.is_published ? "success" : "secondary"}>{c.is_published ? "published" : "hidden"}</Badge>
                  <Badge variant="outline">{c.status.replace("_", " ")}</Badge>
                </div>
              </div>
              <ActionButton variant="ghost" size="icon" aria-label="Delete" confirm={`Delete “${c.name}”?`} action={deleteCertification.bind(null, c.id)}>
                <Trash2 className="text-red-500" />
              </ActionButton>
            </div>
            <div className="mt-3"><CertEditToggle cert={c} /></div>
          </div>
        ))}
        <section className="glass rounded-2xl p-6">
          <h2 className="mb-4 font-semibold">Add certification</h2>
          <CertForm />
        </section>
      </div>
    </>
  );
}
