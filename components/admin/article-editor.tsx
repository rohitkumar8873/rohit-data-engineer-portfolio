"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, ExternalLink, Loader2, Save, Send, Trash2, Columns2, PenLine, X } from "lucide-react";
import { deleteArticle, saveArticle, setArticleStatus } from "@/app/admin/actions/content";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { ArticleLayout } from "@/components/notes/note-article";
import { MarkdownEditor } from "./markdown-editor";
import { ImageField } from "./upload-button";
import { toast } from "./toast";
import type { Category, ContentStatus, Tag } from "@/lib/types";
import { readingTime, slugify, cn } from "@/lib/utils";

export interface ArticleInitial {
  id?: string;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  cover_image: string | null;
  category_id: string | null;
  status: ContentStatus;
  flag: boolean;
  tags: string[];
  published_at?: string | null;
  updated_at?: string | null;
  folder_id?: string | null;
  chapter_number?: number | null;
  author_id?: string | null;
}

export type FolderOption = { id: string; name: string; nextChapter: number };

type Kind = "note" | "post";

export function ArticleEditor({
  kind,
  initial,
  categories,
  folders = [],
  canFlag = true,
  canDelete = true,
}: {
  kind: Kind;
  initial: ArticleInitial;
  categories: Category[];
  folders?: FolderOption[];
  canFlag?: boolean;
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState(initial.title);
  const [slug, setSlug] = useState(initial.slug);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [summary, setSummary] = useState(initial.summary ?? "");
  const [content, setContent] = useState(initial.content);
  const [categoryId, setCategoryId] = useState(initial.category_id ?? "");
  const [tags, setTags] = useState(initial.tags.join(", "));
  const [folderId, setFolderId] = useState(initial.folder_id ?? "");
  const [chapter, setChapter] = useState(initial.chapter_number != null ? String(initial.chapter_number) : "");
  const [flag, setFlag] = useState(initial.flag);
  const [status, setStatus] = useState<ContentStatus>(initial.status);
  const [mode, setMode] = useState<"write" | "split" | "preview">("split");
  const [fullPreview, setFullPreview] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});

  const base = kind === "note" ? "/admin/notes" : "/admin/blogs";
  const publicBase = kind === "note" ? "/notes" : "/blogs";
  const flagLabel = kind === "note" ? "Pin this note" : "Feature this post";
  const summaryLabel = kind === "note" ? "Summary (optional)" : "Excerpt (optional)";

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const mark = <T,>(fn: (v: T) => void) => (v: T) => {
    setDirty(true);
    fn(v);
  };

  const category = categories.find((c) => c.id === categoryId);
  const previewData = useMemo(
    () => ({
      title: title || "Untitled",
      summary: summary || null,
      content,
      reading_time: readingTime(content),
      published_at: initial.published_at ?? new Date().toISOString(),
      category: category ? { name: category.name, slug: category.slug, color: category.color } : null,
      tags: tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t, i) => ({ id: String(i), name: t, slug: slugify(t) }) as Tag),
    }),
    [title, summary, content, initial.published_at, category, tags],
  );

  const submit = (nextStatus: ContentStatus, coverRef?: string) => {
    const form = document.getElementById("article-form") as HTMLFormElement | null;
    const fd = new FormData(form ?? undefined);
    fd.set("title", title);
    fd.set("slug", slug || slugify(title));
    fd.set("summary", summary);
    fd.set("content", content);
    fd.set("category_id", categoryId);
    fd.set("folder_id", folderId);
    fd.set("chapter_number", folderId ? chapter : "");
    fd.set("tags", tags);
    fd.set("status", nextStatus);
    fd.set("flag", flag ? "true" : "false");
    if (coverRef !== undefined) fd.set("cover_image", coverRef);
    if (initial.id) fd.set("id", initial.id);
    start(async () => {
      const res = await saveArticle(kind, fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast("error", res.error);
        return;
      }
      setErrors({});
      setDirty(false);
      setStatus(nextStatus);
      toast("success", res.message ?? "Saved.");
      if (res.data) {
        setSlug(res.data.slug);
        if (!initial.id) router.replace(`${base}/${res.data.id}`);
        else router.refresh();
      }
    });
  };

  return (
    <div>
      <div className="sticky top-14 z-30 -mx-4 mb-6 flex flex-wrap items-center gap-2 border-b border-border bg-background/80 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8 lg:top-0">
        <Badge variant={status === "published" ? "success" : "secondary"}>{status === "published" ? "Published" : "Draft"}</Badge>
        {dirty && <span className="text-xs text-amber-500">Unsaved changes</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setFullPreview(true)}>
            <Eye /> Preview
          </Button>
          {status === "published" && initial.id && (
            <Link href={`${publicBase}/${slug}`} target="_blank" className="inline-flex h-8 items-center gap-1 rounded-md px-3 text-xs hover:bg-accent">
              <ExternalLink className="h-4 w-4" /> View live
            </Link>
          )}
          <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => submit("draft")}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />} {status === "published" ? "Save as draft (unpublish)" : "Save draft"}
          </Button>
          <Button type="button" size="sm" disabled={pending} onClick={() => submit("published")}>
            {pending ? <Loader2 className="animate-spin" /> : <Send />} {status === "published" ? "Update" : "Publish"}
          </Button>
        </div>
      </div>

      <form id="article-form" onSubmit={(e) => e.preventDefault()} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <div className="space-y-5">
            <Field label="Title" error={errors.title?.[0]}>
              <Input
                value={title}
                onChange={(e) => {
                  mark(setTitle)(e.target.value);
                  if (!slugTouched) setSlug(slugify(e.target.value));
                }}
                placeholder="e.g. Understanding SCD Type 2"
                maxLength={200}
                className="h-12 text-lg font-semibold"
              />
            </Field>
            <Field label={summaryLabel} hint="Shown on cards and in search results. Leave empty to use the first lines of the content.">
              <Textarea value={summary} onChange={(e) => mark(setSummary)(e.target.value)} rows={2} maxLength={1000} />
            </Field>
          </div>
          <div className="glass space-y-4 rounded-2xl p-4">
            <Field label="Slug (URL)" hint={`${publicBase}/${slug || "…"}`}>
              <Input
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  mark(setSlug)(slugify(e.target.value));
                }}
                maxLength={200}
              />
            </Field>
            {kind === "note" && (
              <>
                <Field label="Folder" hint="Group this note as a chapter inside a folder.">
                  <Select
                    name="folder_select"
                    value={folderId}
                    onChange={(e) => {
                      const v = e.target.value;
                      mark(setFolderId)(v);
                      const f = folders.find((x) => x.id === v);
                      if (f && !chapter) setChapter(String(f.nextChapter));
                    }}
                  >
                    <option value="">— No folder (Other notes) —</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                {folderId && (
                  <Field label="Chapter number" hint="Chapters are listed in this order." error={errors.chapter_number?.[0]}>
                    <Input type="number" name="chapter_input" min={0} max={9999} value={chapter} onChange={(e) => mark(setChapter)(e.target.value)} />
                  </Field>
                )}
              </>
            )}
            <Field label="Category">
              <Select value={categoryId} onChange={(e) => mark(setCategoryId)(e.target.value)}>
                <option value="">— None —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tags" hint="Comma separated, e.g. scd, dimensional-modeling">
              <Input value={tags} onChange={(e) => mark(setTags)(e.target.value)} />
            </Field>
            {canFlag && <Checkbox label={flagLabel} checked={flag} onChange={(e) => mark(setFlag)(e.target.checked)} />}
          </div>
        </div>

        <ImageField name="cover_image" label="Cover image (optional)" folder={kind === "note" ? "notes" : "blogs"} defaultValue={initial.cover_image} />

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium">Content (Markdown) · {readingTime(content)} min read</span>
            <div className="flex rounded-lg border border-border p-0.5 text-xs">
              {(
                [
                  ["write", PenLine, "Write"],
                  ["split", Columns2, "Split"],
                  ["preview", Eye, "Preview"],
                ] as const
              ).map(([m, Icon, l]) => (
                <button key={m} type="button" onClick={() => setMode(m)} className={cn("flex items-center gap-1 rounded-md px-2.5 py-1", mode === m ? "bg-accent text-foreground" : "text-muted-foreground")}>
                  <Icon className="h-3.5 w-3.5" /> {l}
                </button>
              ))}
            </div>
          </div>
          <div className={cn("grid gap-4", mode === "split" && "xl:grid-cols-2")}>
            {mode !== "preview" && <MarkdownEditor value={content} onChange={mark(setContent)} folder={kind === "note" ? "notes" : "blogs"} />}
            {mode !== "write" && (
              <div className="glass max-h-[80vh] overflow-y-auto rounded-xl">
                <div className="origin-top scale-[0.92]">
                  <ArticleLayout data={previewData} backHref="#" backLabel="" preview />
                </div>
              </div>
            )}
          </div>
          {errors.content?.[0] && <p className="mt-2 text-xs text-red-500">{errors.content[0]}</p>}
        </div>
      </form>

      {initial.id && (
        <div className="mt-10 flex flex-wrap gap-2 border-t border-border pt-6">
          {status === "published" && (
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await setArticleStatus(kind, initial.id!, "draft");
                  if (r.ok) {
                    setStatus("draft");
                    toast("success", r.message ?? "Unpublished");
                    router.refresh();
                  } else toast("error", r.error);
                })
              }
            >
              <EyeOff /> Unpublish
            </Button>
          )}
          {canDelete && (
          <Button
            variant="destructive"
            size="sm"
            disabled={pending}
            onClick={() => {
              if (!window.confirm(`Delete “${title}” permanently?`)) return;
              start(async () => {
                const r = await deleteArticle(kind, initial.id!);
                if (r.ok) {
                  setDirty(false);
                  toast("success", "Deleted.");
                  router.replace(base);
                } else toast("error", r.error);
              });
            }}
          >
            <Trash2 /> Delete
          </Button>
          )}
        </div>
      )}

      {fullPreview && (
        <div className="fixed inset-0 z-[90] overflow-y-auto bg-background" role="dialog" aria-modal="true" aria-label="Preview">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
            <span className="text-sm">
              Preview — this is exactly how it will look when published {status !== "published" && <Badge variant="secondary" className="ml-2">not published yet</Badge>}
            </span>
            <Button variant="ghost" size="sm" onClick={() => setFullPreview(false)}>
              <X /> Close
            </Button>
          </div>
          <ArticleLayout data={previewData} backHref="#" backLabel="" preview />
        </div>
      )}
    </div>
  );
}
