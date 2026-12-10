"use client";
import { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { uploadMedia } from "@/app/admin/actions/media";
import { Button } from "@/components/ui/button";
import { toast } from "./toast";

export function UploadButton({
  folder,
  onUploaded,
  accept = "image/png,image/jpeg,image/webp,image/gif",
  label = "Upload",
  size = "sm",
  variant = "outline",
}: {
  folder: string;
  onUploaded: (url: string, file: File) => void;
  accept?: string;
  label?: string;
  size?: "sm" | "default";
  variant?: "outline" | "default";
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept={accept}
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          if (file.size > 5 * 1024 * 1024) return toast("error", "File is larger than 5 MB.");
          setBusy(true);
          const fd = new FormData();
          fd.set("file", file);
          fd.set("folder", folder);
          const res = await uploadMedia(fd);
          setBusy(false);
          if (res.ok && res.data) {
            onUploaded(res.data.url, file);
            toast("success", "Uploaded.");
          } else if (!res.ok) toast("error", res.error);
        }}
      />
      <Button type="button" variant={variant} size={size} disabled={busy} onClick={() => ref.current?.click()}>
        {busy ? <Loader2 className="animate-spin" /> : <Upload />} {label}
      </Button>
    </>
  );
}

/** URL text input + upload button + thumbnail. */
export function ImageField({ name, label, folder, defaultValue, accept, hint }: { name: string; label: string; folder: string; defaultValue?: string | null; accept?: string; hint?: string }) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const isPdf = url.toLowerCase().endsWith(".pdf");
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">{label}</label>
      <div className="flex gap-2">
        <input
          name={name}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…"
          className="flex h-10 w-full rounded-lg border border-input bg-background/60 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <UploadButton folder={folder} accept={accept} onUploaded={setUrl} size="default" />
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {url && !isPdf && /^https?:\/\//.test(url) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-24 rounded-lg border border-border object-cover" />
      )}
      {url && isPdf && <a href={url} target="_blank" rel="noreferrer" className="text-xs text-violet-500 underline">Open current file</a>}
    </div>
  );
}
