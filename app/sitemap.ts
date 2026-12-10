import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";
import { getFolders, getNotes, getPosts, getProjects } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [p, n, b, f] = await Promise.all([getProjects(), getNotes(), getPosts(), getFolders()]);
  const stat = ["", "/about", "/projects", "/notes", "/blogs", "/certifications", "/contact"].map((x) => ({ url: `${SITE_URL}${x}` }));
  return [
    ...stat,
    ...p.data.map((x) => ({ url: `${SITE_URL}/projects/${x.slug}`, lastModified: x.updated_at })),
    ...n.data.map((x) => ({ url: `${SITE_URL}/notes/${x.slug}`, lastModified: x.updated_at })),
    ...f.data.map((x) => ({ url: `${SITE_URL}/notes/folders/${x.slug}`, lastModified: x.updated_at ?? undefined })),
    ...b.data.map((x) => ({ url: `${SITE_URL}/blogs/${x.slug}`, lastModified: x.updated_at })),
  ];
}
