import type { Metadata } from "next";
import { Award, BadgeCheck, ExternalLink } from "lucide-react";
import { getCertifications } from "@/lib/data";
import { Batch } from "@/components/ui/batch";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorBanner } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Certifications" };

const STATUS = { earned: { label: "Earned", v: "success" }, in_progress: { label: "In progress", v: "cyan" }, planned: { label: "Planned", v: "outline" } } as const;

export default async function CertificationsPage() {
  const { data: certs, error } = await getCertifications();
  return (
    <>
      <PageHeader eyebrow="// credentials" title="Certifications" description="Professional certifications and their verification links." />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <ErrorBanner message={error} className="mb-6" />
        {certs.length === 0 ? (
          <EmptyState icon={<Award className="h-6 w-6" />} title="No certifications published yet" />
        ) : (
          <Batch className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {certs.map((c) => (
              <article key={c.id} className="glass card-hover flex flex-col overflow-hidden rounded-2xl">
                {c.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image_url} alt={`${c.name} certificate`} className="h-44 w-full bg-white/5 object-contain p-4" loading="lazy" />
                ) : (
                  <div className="grid h-32 place-items-center bg-gradient-to-br from-violet-600/20 to-cyan-500/20">
                    <BadgeCheck className="h-12 w-12 text-violet-500" />
                  </div>
                )}
                <div className="flex flex-1 flex-col p-5">
                  <Badge variant={STATUS[c.status].v} className="mb-3 self-start">{STATUS[c.status].label}</Badge>
                  <h2 className="font-semibold leading-snug">{c.name}</h2>
                  <p className="text-sm text-muted-foreground">{c.issuer}</p>
                  {c.description && <p className="mt-2 text-sm text-muted-foreground">{c.description}</p>}
                  <dl className="mt-4 flex-1 space-y-1 text-xs text-muted-foreground">
                    {c.issue_date && <div>Issued: {formatDate(c.issue_date)}</div>}
                    {c.expiry_date && <div>Expires: {formatDate(c.expiry_date)}</div>}
                    {c.credential_id && <div className="break-all font-mono">ID: {c.credential_id}</div>}
                  </dl>
                  {c.verification_url && (
                    <a href={c.verification_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-sm text-violet-500 hover:underline">
                      Verify credential <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </Batch>
        )}
      </div>
    </>
  );
}
