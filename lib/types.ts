export type ContentStatus = "draft" | "published";
export type CategoryKind = "note" | "blog" | "project";

export interface Profile {
  id: string;
  email: string;
  role: "admin" | "user";
  full_name: string;
  headline: string | null;
  intro: string | null;
  about: string | null;
  education: string | null;
  university: string | null;
  company: string | null;
  work_experience: string | null;
  career_journey: string | null;
  goals: string | null;
  interests: string[];
  location: string | null;
  avatar_url: string | null;
  resume_url: string | null;
  resume_updated_at?: string | null;
  resume_filename?: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  twitter_url: string | null;
  website_url: string | null;
  public_email: string | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  kind: CategoryKind;
  description: string | null;
  color: string | null;
  sort_order: number;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
}

/** A write-up section the admin added by hand (title + Markdown). */
export interface CustomSection {
  title: string;
  body: string;
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  business_problem: string | null;
  architecture: string | null;
  data_ingestion: string | null;
  transformations: string | null;
  data_quality: string | null;
  implementation: string | null;
  future_improvements: string | null;
  in_scope: string | null;
  out_of_scope: string | null;
  assumptions: string | null;
  phases: string | null;
  security_notes: string | null;
  project_structure: string | null;
  custom_sections: CustomSection[];
  tech_stack: string[];
  screenshots: string[];
  architecture_diagram_url: string | null;
  cover_image: string | null;
  github_url: string | null;
  demo_url: string | null;
  category_id: string | null;
  is_featured: boolean;
  is_published: boolean;
  sort_order: number;
  source: "manual" | "github";
  github_repo_id: number | null;
  github_full_name: string | null;
  language: string | null;
  topics: string[];
  stars: number;
  forks: number;
  github_pushed_at: string | null;
  github_updated_at: string | null;
  readme: string | null;
  last_synced_at: string | null;
  key_features: string | null;
  default_branch: string | null;
  languages: Record<string, number>;
  github_description: string | null;
  readme_sha: string | null;
  created_at: string;
  updated_at: string;
  category?: Pick<Category, "id" | "name" | "slug" | "color"> | null;
}

export interface Skill {
  id: string;
  name: string;
  group_name: string;
  level: number | null;
  sort_order: number;
}

export interface Certification {
  id: string;
  name: string;
  issuer: string;
  status: "earned" | "in_progress" | "planned";
  issue_date: string | null;
  expiry_date: string | null;
  credential_id: string | null;
  verification_url: string | null;
  image_url: string | null;
  description: string | null;
  is_published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  content: string;
  cover_image: string | null;
  category_id: string | null;
  status: ContentStatus;
  is_pinned: boolean;
  reading_time: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  category?: Pick<Category, "id" | "name" | "slug" | "color"> | null;
  tags?: Tag[];
  folder_id?: string | null;
  chapter_number?: number | null;
  folder?: Pick<NoteFolder, "id" | "name" | "slug"> | null;
  author_name?: string | null;
}

export interface NoteFolder {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  cover_image: string | null;
  category_id: string | null;
  status: ContentStatus;
  is_featured: boolean;
  reading_time: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  category?: Pick<Category, "id" | "name" | "slug" | "color"> | null;
  tags?: Tag[];
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface SiteSettings {
  id: number;
  site_title: string;
  site_description: string;
  hero_greeting: string;
  hero_tagline: string;
  typing_phrases: string[];
  github_username: string;
  show_github_stats: boolean;
  auto_publish_synced_repos: boolean;
  footer_text: string | null;
  updated_at: string;
}

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Internship", "Contract", "Freelance", "Self-employed", "Apprenticeship", "Trainee"] as const;
export const LOCATION_TYPES = ["On-site", "Hybrid", "Remote"] as const;

export interface Experience {
  id: string;
  title: string;
  company: string;
  company_url: string | null;
  logo_url: string | null;
  employment_type: (typeof EMPLOYMENT_TYPES)[number] | null;
  location: string | null;
  location_type: (typeof LOCATION_TYPES)[number] | null;
  start_date: string;
  end_date: string | null;
  is_current: boolean;
  description: string | null;
  skills: string[];
  sort_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export type SuggestionTarget = "note" | "blog" | "project";

export interface Suggestion {
  id: string;
  content_type: SuggestionTarget;
  content_id: string;
  content_title: string | null;
  content_slug: string | null;
  name: string;
  email: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}
