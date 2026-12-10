"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText, Loader2, Trash2 } from "lucide-react";
import { setProfileFile } from "@/app/admin/actions/profile-media";
import { Button } from "@/components/ui/button";
import { UploadButton } from "./upload-button";
import { toast } from "./toast";
import { formatDate } from "@/lib/utils";

function useSave() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const save = (kind: "photo" | "resume", url: string | null, filename?: string) =>
    start(async () => {
      const r = await setProfileFile(kind, url, filename);
      if (r.ok) {
        toast("success", r.message ?? "Saved");
        router.refresh();
      } else toast("error", r.error);
    });
  return { pending, save };
}

export function PhotoCard({ url, name }: { url: string | null; name: string }) {
  const { pending, save } = useSave();
  const initials = name
    .split(" ")
    .map((x) => x[0])
    .join("")
    .slice(0, 2);
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Current profile photo" className="h-32 w-32 rounded-2xl border border-border object-cover" data-testid="current-photo" />
      ) : (
        <div className="grid h-32 w-32 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-cyan-500 text-4xl font-bold text-white">{initials}</div>
      )}
      <div className="space-y-3 text-center sm:text-left">
        <p className="text-sm text-muted-foreground">
          Shown on the About page. Use a square image (at least 400 × 400 px). PNG, JPG, WebP or GIF, up to 5 MB.
          The old photo is deleted from storage when you replace it.
        </p>
        <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
          <UploadButton folder="profile" variant="default" label={url ? "Change photo" : "Upload photo"} onUploaded={(u) => save("photo", u)} />
          {url && (
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => window.confirm("Remove your profile photo?") && save("photo", null)}>
              {pending ? <Loader2 className="animate-spin" /> : <Trash2 />} Remove
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function ResumeCard({ url, filename, updatedAt }: { url: string | null; filename?: string | null; updatedAt?: string | null }) {
  const { pending, save } = useSave();
  return (
    <div className="space-y-4">
      {url ? (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border p-4" data-testid="current-resume">
          <span className="grid h-12 w-12 place-items-center rounded-lg bg-red-500/10 text-red-500">
            <FileText className="h-6 w-6" />
          </span>
          <div className="mr-auto min-w-0">
            <p className="truncate font-medium">{filename || "Resume.pdf"}</p>
            <p className="text-xs text-muted-foreground">{updatedAt ? `Last updated ${formatDate(updatedAt, { dateStyle: "medium", timeStyle: "short" })}` : "Uploaded"}</p>
          </div>
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-md px-3 text-xs hover:bg-accent">
            <Download className="h-4 w-4" /> View
          </a>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">No resume uploaded yet. The “Download Resume” button stays hidden until you add one.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <UploadButton
          folder="resume"
          accept="application/pdf"
          variant="default"
          label={url ? "Replace resume (PDF)" : "Upload resume (PDF)"}
          onUploaded={(u, file) => save("resume", u, file.name)}
        />
        {url && (
          <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => window.confirm("Remove your resume from the site?") && save("resume", null)}>
            {pending ? <Loader2 className="animate-spin" /> : <Trash2 />} Remove
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">PDF only, up to 5 MB. Replacing it updates the download button everywhere at once and deletes the old file.</p>
    </div>
  );
}
