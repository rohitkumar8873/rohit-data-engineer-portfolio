import "server-only";

// Overridable only for local testing against a mock server.
const API = (process.env.GITHUB_API_URL || "https://api.github.com").replace(/\/$/, "");

export interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  fork: boolean;
  archived: boolean;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  forks_count: number;
  watchers_count: number;
  open_issues_count: number;
  homepage: string | null;
  pushed_at: string;
  updated_at: string;
  created_at: string;
  default_branch: string;
}

export interface GithubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  bio: string | null;
  public_repos: number;
  followers: number;
  following: number;
  created_at: string;
}

export class GithubError extends Error {
  constructor(
    message: string,
    public status: number,
    public rateLimited = false,
  ) {
    super(message);
  }
}

function headers(): HeadersInit {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "data-engineer-portfolio",
  };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

async function gh<T>(path: string, revalidate: number | false = 3600): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: headers(),
    ...(revalidate === false ? { cache: "no-store" as const } : { next: { revalidate, tags: ["github"] } }),
  });
  if (!res.ok) {
    const remaining = res.headers.get("x-ratelimit-remaining");
    const rateLimited = (res.status === 403 || res.status === 429) && remaining === "0";
    throw new GithubError(
      rateLimited
        ? "GitHub API rate limit reached (60 requests/hour without a token). Try again later or add a free GITHUB_TOKEN."
        : `GitHub API error ${res.status}`,
      res.status,
      rateLimited,
    );
  }
  return res.json() as Promise<T>;
}

/** All public repositories of a user (paginated, cached for 1 hour). */
export async function getRepos(username: string, revalidate: number | false = 3600) {
  const all: GithubRepo[] = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await gh<GithubRepo[]>(
      `/users/${encodeURIComponent(username)}/repos?per_page=100&page=${page}&sort=pushed&type=owner`,
      revalidate,
    );
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

export async function getUser(username: string) {
  return gh<GithubUser>(`/users/${encodeURIComponent(username)}`);
}

export async function getRepo(fullName: string) {
  return gh<GithubRepo>(`/repos/${fullName}`, false);
}

/** Bytes of code per language, e.g. { Python: 12000, SQL: 800 }. */
export async function getLanguages(fullName: string): Promise<Record<string, number>> {
  try {
    return await gh<Record<string, number>>(`/repos/${fullName}/languages`, false);
  } catch (e) {
    if (e instanceof GithubError && e.rateLimited) throw e;
    return {};
  }
}

/** README markdown + its git SHA (to detect README changes), or null if none. */
export async function getReadme(fullName: string): Promise<{ content: string; sha: string } | null> {
  const res = await fetch(`${API}/repos/${fullName}/readme`, { headers: headers(), cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) {
    if (res.headers.get("x-ratelimit-remaining") === "0") {
      throw new GithubError("GitHub API rate limit reached while reading READMEs.", res.status, true);
    }
    return null;
  }
  const json = (await res.json()) as { content?: string; encoding?: string; sha: string };
  const content = json.content && json.encoding === "base64" ? Buffer.from(json.content, "base64").toString("utf8") : "";
  return { content: content.slice(0, 50000), sha: json.sha };
}

export interface GithubStats {
  user: GithubUser | null;
  repos: GithubRepo[];
  totalStars: number;
  totalForks: number;
  languages: { name: string; count: number }[];
  error?: string;
}

/** Safe stats for the public site. Never throws. */
export async function getGithubStats(username: string): Promise<GithubStats> {
  try {
    const [user, repos] = await Promise.all([getUser(username), getRepos(username)]);
    const own = repos.filter((r) => !r.fork);
    const langs = new Map<string, number>();
    for (const r of own) if (r.language) langs.set(r.language, (langs.get(r.language) ?? 0) + 1);
    return {
      user,
      repos: own,
      totalStars: own.reduce((s, r) => s + r.stargazers_count, 0),
      totalForks: own.reduce((s, r) => s + r.forks_count, 0),
      languages: [...langs.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    };
  } catch (e) {
    return {
      user: null,
      repos: [],
      totalStars: 0,
      totalForks: 0,
      languages: [],
      error: e instanceof Error ? e.message : "GitHub is unavailable right now.",
    };
  }
}

/** Technologies detectable from repo metadata + README text (no guessing beyond keyword matches). */
const TECH_KEYWORDS: [RegExp, string][] = [
  [/\bpyspark\b/i, "PySpark"],
  [/\bapache spark\b|\bspark\b/i, "Apache Spark"],
  [/\bdatabricks\b/i, "Databricks"],
  [/\bdelta lake\b|\bdelta table/i, "Delta Lake"],
  [/\bkafka\b/i, "Apache Kafka"],
  [/\bairflow\b/i, "Apache Airflow"],
  [/\bazure data factory\b/i, "Azure Data Factory"],
  [/\bazure\b/i, "Azure"],
  [/\b(aws|amazon web services)\b/i, "AWS"],
  [/\bsnowflake\b/i, "Snowflake"],
  [/\bdbt\b/i, "dbt"],
  [/\bpandas\b/i, "pandas"],
  [/\bnumpy\b/i, "NumPy"],
  [/\bscikit-learn\b|\bsklearn\b/i, "scikit-learn"],
  [/\bpostgres(ql)?\b/i, "PostgreSQL"],
  [/\bmysql\b/i, "MySQL"],
  [/\bsql\b/i, "SQL"],
  [/\bjupyter\b/i, "Jupyter"],
  [/\bpython\b/i, "Python"],
  [/\breact\b/i, "React"],
  [/\bnext\.?js\b/i, "Next.js"],
  [/\btypescript\b/i, "TypeScript"],
  [/\btailwind/i, "Tailwind CSS"],
  [/\bdocker\b/i, "Docker"],
  [/\bpower ?bi\b/i, "Power BI"],
  [/\bdlt\b|\bdelta live tables\b/i, "Delta Live Tables"],
];

export function detectTechnologies(repo: Pick<GithubRepo, "language" | "topics" | "description">, readme: string | null) {
  const found = new Set<string>();
  if (repo.language) found.add(repo.language === "Jupyter Notebook" ? "Jupyter" : repo.language);
  for (const t of repo.topics ?? []) found.add(t);
  // Only prose counts: code blocks, inline code, URLs and hostnames are ignored to avoid false matches.
  const prose = (readme ?? "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/\bhttps?:\/\/\S+/g, " ")
    .replace(/\b[\w-]+(\.[\w-]+){2,}\b/g, " ");
  const haystack = `${repo.description ?? ""}\n${prose}`;
  for (const [re, name] of TECH_KEYWORDS) if (re.test(haystack)) found.add(name);
  return [...found].slice(0, 15);
}

/** First meaningful paragraph of a README (used only if the repo has no description). */
export function readmeSummary(readme: string | null) {
  if (!readme) return null;
  const paragraphs = readme
    .replace(/<[^>]+>/g, " ")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith("#") && !p.startsWith("![") && !p.startsWith("[![") && !p.startsWith("```") && !p.startsWith("|"));
  const first = paragraphs[0];
  if (!first) return null;
  const clean = first.replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
  return clean.length > 400 ? clean.slice(0, 400) + "…" : clean;
}

/** Guess a project category name from detected technologies (admin can change it). */
export function suggestCategory(techs: string[], language: string | null) {
  const t = techs.map((x) => x.toLowerCase());
  if (t.some((x) => x.includes("databricks")) && t.some((x) => x.includes("azure"))) return "Azure Databricks";
  if (t.some((x) => x.includes("kafka"))) return "Kafka";
  if (t.some((x) => x.includes("pyspark") || x.includes("spark"))) return "PySpark";
  if (t.some((x) => x.includes("kafka"))) return "Kafka";
  if (language === "PLpgSQL" || language === "TSQL" || t.includes("sql")) return "SQL";
  if (["javascript", "typescript", "html", "css", "react", "next.js"].some((x) => t.includes(x))) return "Frontend";
  if (language === "Python" || language === "Jupyter Notebook") return "Python";
  return null;
}
