"use client";
import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { LinkedinIcon, XIcon } from "./icons";

export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const cls = "glass grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:text-foreground";
  return (
    <div className="flex items-center gap-2">
      <span className="mr-1 text-xs text-muted-foreground">Share</span>
      <a className={cls} href={`https://www.linkedin.com/sharing/share-offsite/?url=${u}`} target="_blank" rel="noreferrer" aria-label="Share on LinkedIn">
        <LinkedinIcon />
      </a>
      <a className={cls} href={`https://twitter.com/intent/tweet?url=${u}&text=${t}`} target="_blank" rel="noreferrer" aria-label="Share on X">
        <XIcon />
      </a>
      <button
        className={cls}
        aria-label="Copy link"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {}
        }}
      >
        {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Link2 className="h-4 w-4" />}
      </button>
    </div>
  );
}
