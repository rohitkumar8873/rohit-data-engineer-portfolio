"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { saveCertification } from "@/app/admin/actions/profile";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { ImageField } from "./upload-button";
import { toast } from "./toast";
import type { Certification } from "@/lib/types";

export function CertForm({ cert, onDone }: { cert?: Partial<Certification>; onDone?: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  return (
    <form
      className="grid gap-4 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        if (cert?.id) fd.set("id", cert.id);
        start(async () => {
          const r = await saveCertification(fd);
          if (!r.ok) {
            setErrors(r.fieldErrors ?? {});
            return toast("error", r.error);
          }
          setErrors({});
          toast("success", r.message ?? "Saved");
          if (!cert?.id) (e.target as HTMLFormElement).reset();
          router.refresh();
          onDone?.();
        });
      }}
    >
      <Field label="Certificate name" error={errors.name?.[0]}><Input name="name" defaultValue={cert?.name ?? ""} required /></Field>
      <Field label="Issuing organization" error={errors.issuer?.[0]}><Input name="issuer" defaultValue={cert?.issuer ?? "Databricks"} required /></Field>
      <Field label="Status">
        <Select name="status" defaultValue={cert?.status ?? "earned"}>
          <option value="earned">Earned</option>
          <option value="in_progress">In progress</option>
          <option value="planned">Planned</option>
        </Select>
      </Field>
      <Field label="Credential ID" error={errors.credential_id?.[0]}><Input name="credential_id" defaultValue={cert?.credential_id ?? ""} /></Field>
      <Field label="Issue date" error={errors.issue_date?.[0]}><Input type="date" name="issue_date" defaultValue={cert?.issue_date ?? ""} /></Field>
      <Field label="Expiry date" error={errors.expiry_date?.[0]}><Input type="date" name="expiry_date" defaultValue={cert?.expiry_date ?? ""} /></Field>
      <Field label="Verification link" error={errors.verification_url?.[0]} className="md:col-span-2"><Input name="verification_url" defaultValue={cert?.verification_url ?? ""} placeholder="https://credentials.databricks.com/…" /></Field>
      <div className="md:col-span-2"><ImageField name="image_url" label="Certificate image" folder="certifications" defaultValue={cert?.image_url} /></div>
      <Field label="Description (optional)" className="md:col-span-2"><Textarea name="description" defaultValue={cert?.description ?? ""} rows={2} /></Field>
      <Field label="Sort order"><Input type="number" name="sort_order" defaultValue={cert?.sort_order ?? 0} /></Field>
      <div className="flex items-end"><Checkbox name="is_published" label="Published (visible on site)" defaultChecked={cert?.is_published ?? false} /></div>
      <div className="md:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Save />} Save certification</Button>
      </div>
    </form>
  );
}

export function CertEditToggle({ cert }: { cert: Certification }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen((v) => !v)}>{open ? "Close" : "Edit"}</Button>
      {open && <div className="mt-4"><CertForm cert={cert} onDone={() => setOpen(false)} /></div>}
    </div>
  );
}
