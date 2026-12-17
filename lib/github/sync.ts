import "server-only";
import { detectTechnologies, readmeSummary, suggestCategory, type GithubRepo } from "./index";
import { absolutizeReadmeUrl, extractFromReadme } from "./readme-parser";

/** Project content fields that can be generated from a README. */
export const GENERATED_FIELDS = [
  "description",
  "business_problem",
  "architecture",
  "data_ingestion",
  "transformations",
  "data_quality",
  "implementation",
  "key_features",
  "future_improvements",
  "in_scope",
  "out_of_scope",
  "assumptions",
  "phases",
  "security_notes",
  "project_structure",
  "tech_stack",
] as const;
export type GeneratedField = (typeof GENERATED_FIELDS)[number];

export const FIELD_LABELS: Record<GeneratedField, string> = {
  description: "Overview / description",
  business_problem: "Problem statement",
  architecture: "Architecture",
  data_ingestion: "Data ingestion",
  transformations: "Transformations",
  data_quality: "Data quality",
  implementation: "Implementation details",
  key_features: "Key features",
  future_improvements: "Future improvements",
  in_scope: "In scope",
  out_of_scope: "Out of scope",
  assumptions: "Assumptions",
  phases: "Phases",
  security_notes: "Security notes",
  project_structure: "Project structure",
  tech_stack: "Technologies",
};

export type GeneratedContent = Record<Exclude<GeneratedField, "tech_stack">, string | null> & { tech_stack: string[]; screenshots: string[]; categoryName: string | null };

/** Builds the project presentation from repository data only (nothing invented). */
export function generateFromRepo(repo: Pick<GithubRepo, "description" | "language" | "topics" | "full_name" | "default_branch">, readme: string | null, languages: Record<string, number>): GeneratedContent {
  const x = extractFromReadme(readme);
  const tech = Array.from(new Set([...detectTechnologies(repo, readme), ...Object.keys(languages), ...x.tech_from_readme])).slice(0, 20);
  return {
    description: repo.description?.trim() || x.overview || readmeSummary(readme),
    business_problem: x.business_problem,
    architecture: x.architecture,
    data_ingestion: x.data_ingestion,
    transformations: x.transformations,
    data_quality: x.data_quality,
    implementation: x.implementation,
    key_features: x.key_features,
    future_improvements: x.future_improvements,
    in_scope: x.in_scope,
    out_of_scope: x.out_of_scope,
    assumptions: x.assumptions,
    phases: x.phases,
    security_notes: x.security_notes,
    project_structure: x.project_structure,
    tech_stack: tech,
    screenshots: x.images.map((src) => absolutizeReadmeUrl(src, repo.full_name, repo.default_branch || "main")).filter((u) => /^https:\/\//.test(u)),
    categoryName: suggestCategory(tech, repo.language),
  };
}

export function sameValue(a: unknown, b: unknown) {
  const norm = (v: unknown) => (Array.isArray(v) ? [...v].map(String).sort().join("|") : String(v ?? "").replace(/\r\n?/g, "\n").trim());
  return norm(a) === norm(b);
}
