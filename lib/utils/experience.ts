import type { Experience } from "@/lib/types";

const fmt = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

/** LinkedIn-style duration, e.g. "2 yrs 3 mos". */
export function experienceDuration(start: string, end: string | null) {
  const s = new Date(`${start.slice(0, 10)}T00:00:00Z`);
  const e = end ? new Date(`${end.slice(0, 10)}T00:00:00Z`) : new Date();
  const months = Math.max(1, (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth()) + 1);
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? `${y} yr${y > 1 ? "s" : ""}` : "", m ? `${m} mo${m > 1 ? "s" : ""}` : ""].filter(Boolean).join(" ");
}

/** e.g. "Jan 2024 – Present · 1 yr 11 mos" */
export function experienceRange(x: Pick<Experience, "start_date" | "end_date" | "is_current">) {
  const end = x.is_current ? null : x.end_date;
  return `${fmt(x.start_date)} – ${end ? fmt(end) : "Present"} · ${experienceDuration(x.start_date, end)}`;
}
