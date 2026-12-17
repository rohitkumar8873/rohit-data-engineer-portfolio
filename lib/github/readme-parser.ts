/**
 * Extracts project sections from a README by matching its headings.
 * It only COPIES text that exists in the README – nothing is generated
 * or invented. Fields with no matching section stay empty so the admin
 * can fill them in by hand.
 */

export interface ExtractedProject {
  overview: string | null;
  business_problem: string | null;
  architecture: string | null;
  data_ingestion: string | null;
  transformations: string | null;
  data_quality: string | null;
  implementation: string | null;
  key_features: string | null;
  future_improvements: string | null;
  in_scope: string | null;
  out_of_scope: string | null;
  assumptions: string | null;
  phases: string | null;
  security_notes: string | null;
  project_structure: string | null;
  tech_from_readme: string[];
  images: string[];
}

type Field = Exclude<keyof ExtractedProject, "tech_from_readme" | "images" | "overview"> | "overview" | "tech";

// Order matters: the first matching rule wins, so the specific
// sections (scope, phases, security, structure) come before the broad ones.
const RULES: [RegExp, Field][] = [
  [/\b(out[- ]of[- ]scope|not in scope|non[- ]goals?)\b/i, "out_of_scope"],
  [/\b(in[- ]scope)\b|^(project )?scope$/i, "in_scope"],
  [/\bassumptions?\b/i, "assumptions"],
  [/^(phase|stage|milestone|sprint)s?\b|\b(phases|milestones|roadmap phases)\b/i, "phases"],
  [/\bsecurity\b/i, "security_notes"],
  [/\b(project|folder|directory|repo|repository|file|code|source)\s+(structure|layout|tree|organi[sz]ation)\b|^structure$/i, "project_structure"],
  [/^(overview|about|introduction|description|summary|project overview|about the project)\b/i, "overview"],
  [/(problem|motivation|objective|goal|business case|use case|why|purpose|used for)/i, "business_problem"],
  [/(architecture|design|data flow|pipeline flow|system design|workflow|diagram)/i, "architecture"],
  [/(ingest|source|extract|data source|dataset)/i, "data_ingestion"],
  [/(transform|processing|cleaning|etl|elt|medallion|bronze|silver|gold)/i, "transformations"],
  [/(quality|validation|testing|tests|expectations)/i, "data_quality"],
  [/(feature|highlight|capabilit|what it does)/i, "key_features"],
  [/(future|roadmap|todo|to-do|improvement|next steps|enhancement)/i, "future_improvements"],
  [/(tech|stack|built with|tools|technolog|requirements|dependencies)/i, "tech"],
  [/(implementation|how it works|approach|methodology|steps|usage|getting started|setup|installation|how to run|run locally|running|deploy|logic|details|orchestration)/i, "implementation"],
];

const SINGLE_TOPIC = new Set<Field>(["in_scope", "out_of_scope", "assumptions", "security_notes", "project_structure"]);

const SKIP = /(table of contents|contents|license|contributing|contributors|author|contact|acknowledg|support|badges|star history)/i;

interface Section {
  heading: string;
  level: number;
  body: string;
}

function splitSections(md: string): { preamble: string; sections: Section[] } {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const sections: Section[] = [];
  let preamble: string[] = [];
  let current: Section | null = null;
  let inFence = false;
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    const m = !inFence && /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) {
      if (current) sections.push(current);
      current = { heading: m[2].replace(/[*_`]|:$/g, "").replace(/^[^\p{L}\p{N}]+/u, "").trim(), level: m[1].length, body: "" };
      continue;
    }
    if (current) current.body += line + "\n";
    else preamble.push(line);
  }
  if (current) sections.push(current);
  // Drop a leading H1 title from the preamble.
  preamble = preamble.filter((l) => !/^\s*<\/?(p|div|h1|img|br)[^>]*>\s*$/i.test(l));
  return { preamble: preamble.join("\n").trim(), sections };
}

function cleanBody(body: string) {
  const t = body
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return t.length ? t.slice(0, 15000) : null;
}

function firstParagraph(md: string) {
  const p = md
    .split(/\n\s*\n/)
    .map((x) => x.trim())
    .find((x) => x && !/^(!\[|\[!\[|<|```|\||#)/.test(x));
  if (!p) return null;
  return p
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|__|`/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1000);
}

export function extractFromReadme(readme: string | null | undefined): ExtractedProject {
  const out: ExtractedProject = {
    overview: null,
    business_problem: null,
    architecture: null,
    data_ingestion: null,
    transformations: null,
    data_quality: null,
    implementation: null,
    key_features: null,
    future_improvements: null,
    in_scope: null,
    out_of_scope: null,
    assumptions: null,
    phases: null,
    security_notes: null,
    project_structure: null,
    tech_from_readme: [],
    images: [],
  };
  if (!readme?.trim()) return out;

  const { preamble, sections } = splitSections(readme);

  const MAX = 19000;
  const MAX_PHASES = 49000;
  let parentField: Field | null = null;
  let parentLevel = 0;
  for (const s of sections) {
    const body = cleanBody(s.body);
    // Top-level title: its first paragraph is the overview.
    if (s.level === 1) {
      parentField = null;
      parentLevel = 1;
      if (body && !out.overview) out.overview = firstParagraph(body);
      continue;
    }
    if (SKIP.test(s.heading)) {
      parentField = null;
      parentLevel = s.level;
      continue;
    }
    const own = RULES.find(([re]) => re.test(s.heading))?.[1] ?? null;
    let field: Field | null;
    if (s.level <= 2 || s.level <= parentLevel) {
      field = own;
      parentField = own;
      parentLevel = s.level;
    } else {
      // Sub-sections take their own match, or inherit their parent section's field.
      field = own && own !== "overview" ? own : parentField;
    }
    if (!field || !body) continue;
    if (field === "overview") {
      if (!out.overview) out.overview = firstParagraph(body);
      continue;
    }
    if (field === "tech") {
      const items = body
        .split("\n")
        .map((l) => l.replace(/^\s*[-*+]\s+|^\s*\d+\.\s+/, "").replace(/[*_`]/g, "").trim())
        .filter((l) => l && l.length < 60 && !l.startsWith("|") && !l.startsWith("!") && !l.startsWith("#"));
      out.tech_from_readme.push(...items.map((i) => i.split(/[:–—-]\s/)[0].trim()).filter((i) => i && i.length < 40));
      continue;
    }
    const existing = out[field];
    // Phases are usually many "## Phase N: …" sections: keep each one's heading.
    // A sub-heading that just names its own section ("### In scope") is dropped.
    const namesSection = own === field && SINGLE_TOPIC.has(field);
    const keepHeading = (s.level >= 3 && !namesSection) || (field === "phases" && own === "phases");
    const block = keepHeading ? `${"#".repeat(Math.min(Math.max(s.level, 3), 4))} ${s.heading}\n\n${body}` : body;
    const merged = existing ? `${existing}\n\n${block}` : block;
    const limit = field === "phases" ? MAX_PHASES : MAX;
    let value = merged.length > limit ? merged.slice(0, limit).replace(/\n[^\n]*$/, "") : merged;
    if ((value.match(/^\s*(```|~~~)/gm) ?? []).length % 2 === 1) value += "\n```";
    out[field] = merged.length > limit ? `${value}\n\n…` : value;
  }

  if (!out.overview) out.overview = firstParagraph(preamble) ?? (sections[0] ? firstParagraph(sections[0].body) : null);

  const imgRe = /!\[[^\]]*\]\(([^)\s]+)[^)]*\)|<img[^>]+src=["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = imgRe.exec(readme))) {
    const src = m[1] || m[2];
    if (src && !/shields\.io|badge|komarev|github-readme-stats|vercel\.app\/api/i.test(src)) out.images.push(src);
  }
  out.tech_from_readme = [...new Set(out.tech_from_readme)].slice(0, 20);
  out.images = [...new Set(out.images)].slice(0, 10);
  return out;
}

/** Turns relative README image paths into absolute raw.githubusercontent URLs. */
export function absolutizeReadmeUrl(src: string, fullName: string, branch: string) {
  if (/^https?:\/\//i.test(src)) return src;
  const clean = src.replace(/^\.?\//, "");
  return `https://raw.githubusercontent.com/${fullName}/${branch}/${clean}`;
}
