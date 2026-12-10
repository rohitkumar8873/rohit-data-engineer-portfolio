"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Folder, FolderPlus, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { deleteFolder, saveFolder } from "@/app/admin/actions/content";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { toast } from "./toast";
import { cn } from "@/lib/utils";

export type AdminFolder = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  total: number;
  published: number;
  canEdit: boolean;
};

function FolderForm({ initial, onDone }: { initial?: AdminFolder; onDone: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <form
      aria-label={initial ? "Edit folder" : "New folder"}
      className="space-y-3 rounded-xl border border-violet-500/40 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        if (initial) fd.set("id", initial.id);
        start(async () => {
          const r = await saveFolder(fd);
          if (r.ok) {
            toast("success", r.message ?? "Saved");
            router.refresh();
            onDone();
          } else toast("error", r.error);
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
        <Input name="name" required maxLength={120} defaultValue={initial?.name} placeholder="Folder name, e.g. PySpark" aria-label="Folder name" />
        <Input name="sort_order" type="number" defaultValue={initial?.sort_order ?? 0} aria-label="Order" title="Order (lower first)" />
      </div>
      <Textarea name="description" rows={2} maxLength={1000} defaultValue={initial?.description ?? ""} placeholder="Short description (optional)" aria-label="Folder description" />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Save />} {initial ? "Save folder" : "Create folder"}</Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}><X /> Cancel</Button>
      </div>
    </form>
  );
}

/** Folder cards above the notes table: create, rename, delete, add chapter. */
export function FolderManager({ folders, canDelete, activeFolder }: { folders: AdminFolder[]; canDelete: boolean; activeFolder?: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="mb-6 space-y-3" aria-label="Folders">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Folders</h2>
        {editing === null && (
          <Button size="sm" variant="outline" onClick={() => setEditing("new")}><FolderPlus /> New folder</Button>
        )}
      </div>
      {editing === "new" && <FolderForm onDone={() => setEditing(null)} />}
      {folders.length === 0 && editing !== "new" && (
        <p className="text-sm text-muted-foreground">No folders yet. Create one (e.g. “PySpark” or “SQL”), then add notes to it as chapters.</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {folders.map((f) =>
          editing === f.id ? (
            <FolderForm key={f.id} initial={f} onDone={() => setEditing(null)} />
          ) : (
            <div key={f.id} className={cn("glass rounded-xl p-4", activeFolder === f.id && "ring-2 ring-violet-500")}>
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet-500/10 text-violet-500"><Folder className="h-4 w-4" /></span>
                <div className="mr-auto min-w-0">
                  <Link href={`/admin/notes?folder=${f.id}`} className="font-medium hover:text-violet-500">{f.name}</Link>
                  <p className="text-xs text-muted-foreground">{f.total} chapter{f.total === 1 ? "" : "s"} · {f.published} published</p>
                </div>
                {f.canEdit && (
                  <Button size="icon" variant="ghost" aria-label={`Rename ${f.name}`} title="Edit folder" onClick={() => setEditing(f.id)}><Pencil /></Button>
                )}
                {canDelete && (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete folder ${f.name}`}
                    title="Delete folder (notes are kept)"
                    disabled={pending}
                    onClick={() => {
                      if (!window.confirm(`Delete the folder “${f.name}”? Its ${f.total} note(s) are kept and moved to “Other notes”.`)) return;
                      start(async () => {
                        const r = await deleteFolder(f.id);
                        if (r.ok) {
                          toast("success", r.message ?? "Deleted");
                          router.refresh();
                        } else toast("error", r.error);
                      });
                    }}
                  >
                    <Trash2 className="text-red-500" />
                  </Button>
                )}
              </div>
              <Link href={`/admin/notes/new?folder=${f.id}`} className={cn(buttonVariants({ size: "sm", variant: "ghost" }), "mt-2 -ml-2")}>
                <Plus /> Add chapter
              </Link>
            </div>
          ),
        )}
      </div>
    </section>
  );
}
