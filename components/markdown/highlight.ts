import hljs from "highlight.js/lib/common";
import scala from "highlight.js/lib/languages/scala";

if (!hljs.getLanguage("scala")) hljs.registerLanguage("scala", scala);

const ALIASES: Record<string, string> = { pyspark: "python", py: "python", spark: "python", sparksql: "sql", tsql: "sql", plpgsql: "sql", sh: "bash", shell: "bash", yml: "yaml", js: "javascript", ts: "typescript" };

export const LANG_LABEL: Record<string, string> = {
  sql: "SQL",
  sparksql: "Spark SQL",
  pyspark: "PySpark",
  python: "Python",
  py: "Python",
  scala: "Scala",
  bash: "Bash",
  sh: "Shell",
  json: "JSON",
  yaml: "YAML",
  yml: "YAML",
  javascript: "JavaScript",
  typescript: "TypeScript",
  text: "Text",
};

/** Returns escaped, highlighted HTML (highlight.js escapes all input). */
export function highlight(code: string, lang: string) {
  const l = ALIASES[lang] ?? lang;
  try {
    if (hljs.getLanguage(l)) return hljs.highlight(code, { language: l, ignoreIllegals: true }).value;
  } catch {
    /* fall through */
  }
  return code.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
