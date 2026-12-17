"use server";
import { assertAdmin } from "@/lib/auth";
import { GithubError, getLanguages, getReadme, getRepo, getRepos } from "@/lib/github";
import { FIELD_LABELS, GENERATED_FIELDS, generateFromRepo, sameValue, type GeneratedField } from "@/lib/github/sync";
import { slugify } from "@/lib/utils";
import type { ActionResult } from "@/lib/types";
import { friendlyDbError, refreshSite } from "./_shared";

export type RepoStatus = "new" | "imported" | "updated" | "ignored";

export interface DiscoveredRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  topics: string[];
  stars: number;
  forks: number;
  pushed_at: string;
  updated_at: string;
  default_branch: string;
  fork: boolean;
  archived: boolean;
  status: RepoStatus;
  project?: { id: string; slug: string; title: string; is_published: boolean };
  changes?: string[];
}

function ghError(e: unknown): string {
  if (e instanceof GithubError) return e.message;
  return e instanceof Error ? e.message : "GitHub request failed";
}

async function username(supabase: Awaited<ReturnType<typeof assertAdmin>>["supabase"]) {
  const { data } = await supabase.from("site_settings").select("github_username").eq("id", 1).maybeSingle();
  return (data?.github_username as string | undefined) ?? "rohitkumar8873";
}

/**
 * "Sync GitHub Repositories": fetches every public repo, compares with the
 * portfolio and classifies each as new / updated / imported / ignored.
 * Also refreshes stars, forks and topics of already-imported projects
 * (pure statistics, never the descriptions you wrote).
 */
export async function discoverRepos(): Promise<ActionResult<{ repos: DiscoveredRepo[]; username: string; syncedAt: string }>> {
  try {
    const { supabase } = await assertAdmin();
    const user = await username(supabase);
    const repos = await getRepos(user, false);

    const [{ data: projects }, { data: ignored }] = await Promise.all([
      supabase.from("projects").select("id,slug,title,is_published,github_repo_id,github_url,github_pushed_at,github_description"),
      supabase.from("github_ignored_repos").select("github_repo_id"),
    ]);
    const byRepoId = new Map((projects ?? []).filter((p) => p.github_repo_id).map((p) => [Number(p.github_repo_id), p]));
    const byUrl = new Map((projects ?? []).filter((p) => p.github_url).map((p) => [String(p.github_url).toLowerCase().replace(/\/$/, ""), p]));
    const ignoredIds = new Set((ignored ?? []).map((r) => Number(r.github_repo_id)));

    const result: DiscoveredRepo[] = [];
    for (const r of repos) {
      const project = byRepoId.get(r.id) ?? byUrl.get(r.html_url.toLowerCase());
      let status: RepoStatus = "new";
      const changes: string[] = [];
      if (project) {
        status = "imported";
        if (project.github_pushed_at && new Date(r.pushed_at) > new Date(project.github_pushed_at)) changes.push("new commits / README");
        if (project.github_repo_id && !sameValue(project.github_description, r.description)) changes.push("description");
        if (changes.length) status = "updated";
        // Statistics only – safe to keep fresh automatically.
        if (project.github_repo_id) {
          await supabase
            .from("projects")
            .update({ stars: r.stargazers_count, forks: r.forks_count, topics: r.topics ?? [], language: r.language })
            .eq("id", project.id);
        }
      } else if (ignoredIds.has(r.id)) status = "ignored";
      result.push({
        id: r.id,
        name: r.name,
        full_name: r.full_name,
        html_url: r.html_url,
        description: r.description,
        language: r.language,
        topics: r.topics ?? [],
        stars: r.stargazers_count,
        forks: r.forks_count,
        pushed_at: r.pushed_at,
        updated_at: r.updated_at,
        default_branch: r.default_branch,
        fork: r.fork,
        archived: r.archived,
        status,
        project: project ? { id: project.id, slug: project.slug, title: project.title, is_published: project.is_published } : undefined,
        changes,
      });
    }
    const order: Record<RepoStatus, number> = { new: 0, updated: 1, imported: 2, ignored: 3 };
    result.sort((a, b) => order[a.status] - order[b.status] || +new Date(b.pushed_at) - +new Date(a.pushed_at));
    refreshSite();
    return { ok: true, data: { repos: result, username: user, syncedAt: new Date().toISOString() } };
  } catch (e) {
    return { ok: false, error: ghError(e) };
  }
}

/**
 * "Import New Repository": imports the selected repos as UNPUBLISHED projects
 * with content extracted from their README. Duplicates are impossible:
 * github_repo_id is UNIQUE and existing projects (by id or URL) are skipped.
 */
export async function importRepos(fullNames: string[]): Promise<ActionResult<{ imported: string[]; skipped: string[]; failed: { name: string; error: string }[] }>> {
  try {
    const { supabase } = await assertAdmin();
    const user = (await username(supabase)).toLowerCase();
    const names = Array.from(new Set(fullNames)).filter((n) => n.toLowerCase().startsWith(`${user}/`)).slice(0, 15);
    if (!names.length) return { ok: false, error: "Select at least one repository." };

    const { data: cats } = await supabase.from("categories").select("id,name").eq("kind", "project");
    const catId = (name: string | null) => (name ? (cats ?? []).find((c) => c.name.toLowerCase() === name.toLowerCase())?.id ?? null : null);

    const imported: string[] = [];
    const skipped: string[] = [];
    const failed: { name: string; error: string }[] = [];

    for (const fullName of names) {
      try {
        const repo = await getRepo(fullName);
        const { data: existing } = await supabase
          .from("projects")
          .select("id")
          .or(`github_repo_id.eq.${repo.id},github_url.eq."${repo.html_url}"`)
          .limit(1);
        if (existing?.length) {
          skipped.push(fullName);
          continue;
        }
        const [readme, languages] = await Promise.all([getReadme(fullName), getLanguages(fullName)]);
        const gen = generateFromRepo(repo, readme?.content ?? null, languages);
        const { error } = await supabase.from("projects").insert({
          title: repo.name.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim(),
          slug: slugify(repo.name),
          description: gen.description,
          business_problem: gen.business_problem,
          architecture: gen.architecture,
          data_ingestion: gen.data_ingestion,
          transformations: gen.transformations,
          data_quality: gen.data_quality,
          implementation: gen.implementation,
          key_features: gen.key_features,
          future_improvements: gen.future_improvements,
          in_scope: gen.in_scope,
          out_of_scope: gen.out_of_scope,
          assumptions: gen.assumptions,
          phases: gen.phases,
          security_notes: gen.security_notes,
          project_structure: gen.project_structure,
          tech_stack: gen.tech_stack,
          screenshots: gen.screenshots,
          category_id: catId(gen.categoryName),
          github_url: repo.html_url,
          demo_url: repo.homepage && /^https?:\/\//.test(repo.homepage) ? repo.homepage : null,
          is_published: false, // requires the admin's approval
          source: "github",
          github_repo_id: repo.id,
          github_full_name: repo.full_name,
          github_description: repo.description,
          language: repo.language,
          languages,
          topics: repo.topics ?? [],
          stars: repo.stargazers_count,
          forks: repo.forks_count,
          default_branch: repo.default_branch,
          github_pushed_at: repo.pushed_at,
          github_updated_at: repo.updated_at,
          github_size_kb: (repo as { size?: number }).size ?? null,
          readme: readme?.content ?? null,
          readme_sha: readme?.sha ?? null,
          last_synced_at: new Date().toISOString(),
        });
        if (error) {
          if (/duplicate key/i.test(error.message)) skipped.push(fullName);
          else failed.push({ name: fullName, error: friendlyDbError(error.message) });
        } else imported.push(fullName);
      } catch (e) {
        failed.push({ name: fullName, error: ghError(e) });
        if (e instanceof GithubError && e.rateLimited) break;
      }
    }
    refreshSite();
    return {
      ok: true,
      message: `Imported ${imported.length} as unpublished draft${imported.length === 1 ? "" : "s"}${skipped.length ? `, skipped ${skipped.length} already in the portfolio` : ""}${failed.length ? `, ${failed.length} failed` : ""}.`,
      data: { imported, skipped, failed },
    };
  } catch (e) {
    return { ok: false, error: ghError(e) };
  }
}

export interface FieldChange {
  field: GeneratedField;
  label: string;
  current: string;
  proposed: string;
  manuallyEdited: boolean;
}

/**
 * "Refresh Repository": pulls the latest repo data. Statistics, README text
 * and metadata are stored immediately; content fields are only RETURNED as
 * proposed changes so you can review them – nothing you wrote is overwritten.
 */
export async function refreshRepo(projectId: string): Promise<ActionResult<{ changes: FieldChange[]; readmeChanged: boolean }>> {
  try {
    const { supabase } = await assertAdmin();
    const { data: p, error } = await supabase.from("projects").select("*").eq("id", projectId).single();
    if (error || !p) return { ok: false, error: "Project not found." };
    const fullName: string | null = p.github_full_name ?? (p.github_url ? String(p.github_url).replace(/^https:\/\/github\.com\//i, "").replace(/\/$/, "") : null);
    if (!fullName || !/^[\w.-]+\/[\w.-]+$/.test(fullName)) return { ok: false, error: "This project is not linked to a GitHub repository. Add its GitHub URL first." };

    const repo = await getRepo(fullName);
    const [readme, languages] = await Promise.all([getReadme(fullName), getLanguages(fullName)]);
    const before = generateFromRepo({ ...repo, description: p.github_description }, p.readme, p.languages ?? {});
    const after = generateFromRepo(repo, readme?.content ?? null, languages);

    const changes: FieldChange[] = [];
    for (const f of GENERATED_FIELDS) {
      const current = p[f];
      const proposed = after[f];
      if (sameValue(current, proposed) || proposed == null || (Array.isArray(proposed) && !proposed.length)) continue;
      changes.push({
        field: f,
        label: FIELD_LABELS[f],
        current: Array.isArray(current) ? current.join(", ") : (current ?? ""),
        proposed: Array.isArray(proposed) ? proposed.join(", ") : proposed,
        // If the stored value differs from what the OLD readme produced, the admin edited it.
        manuallyEdited: Boolean(current && (Array.isArray(current) ? current.length : String(current).trim())) && !sameValue(current, before[f]),
      });
    }

    const { error: upErr } = await supabase
      .from("projects")
      .update({
        source: "github",
        github_repo_id: repo.id,
        github_full_name: repo.full_name,
        github_url: p.github_url ?? repo.html_url,
        language: repo.language,
        languages,
        topics: repo.topics ?? [],
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        default_branch: repo.default_branch,
        github_pushed_at: repo.pushed_at,
        github_updated_at: repo.updated_at,
        readme: readme?.content ?? null,
        readme_sha: readme?.sha ?? null,
        last_synced_at: new Date().toISOString(),
        // stored as-of-now so later refreshes can detect manual edits
        github_description: repo.description,
      })
      .eq("id", projectId);
    if (upErr) return { ok: false, error: friendlyDbError(upErr.message) };
    refreshSite();
    return {
      ok: true,
      message: changes.length ? `${changes.length} field(s) can be updated from GitHub. Review them below.` : "Repository statistics refreshed. Content is already up to date.",
      data: { changes, readmeChanged: (readme?.sha ?? null) !== p.readme_sha },
    };
  } catch (e) {
    return { ok: false, error: ghError(e) };
  }
}

/** "Update Project Details": applies only the fields you confirmed, using the README stored by the last refresh. */
export async function applyRepoChanges(projectId: string, fields: string[]): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const allowed = fields.filter((f): f is GeneratedField => (GENERATED_FIELDS as readonly string[]).includes(f));
    if (!allowed.length) return { ok: false, error: "Select at least one field to update." };
    const { data: p } = await supabase.from("projects").select("*").eq("id", projectId).single();
    if (!p) return { ok: false, error: "Project not found." };
    const gen = generateFromRepo(
      { description: p.github_description, language: p.language, topics: p.topics, full_name: p.github_full_name ?? "", default_branch: p.default_branch ?? "main" },
      p.readme,
      p.languages ?? {},
    );
    const update: Record<string, unknown> = {};
    for (const f of allowed) update[f] = gen[f];
    const { error } = await supabase.from("projects").update(update).eq("id", projectId);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    refreshSite();
    return { ok: true, message: `Updated ${allowed.length} field(s) from GitHub.` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}

export async function setRepoIgnored(repoId: number, fullName: string, ignored: boolean): Promise<ActionResult> {
  try {
    const { supabase } = await assertAdmin();
    const { error } = ignored
      ? await supabase.from("github_ignored_repos").upsert({ github_repo_id: repoId, full_name: fullName })
      : await supabase.from("github_ignored_repos").delete().eq("github_repo_id", repoId);
    if (error) return { ok: false, error: friendlyDbError(error.message) };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed" };
  }
}
