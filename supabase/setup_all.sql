-- AUTO-GENERATED: all migrations concatenated in order. Paste into Supabase → SQL Editor → Run.
-- (Same content as supabase/migrations/*.sql — use one or the other, not both.)

-- =====================================================================
-- Rohit Kumar – Data Engineer Portfolio
-- Migration 1: core schema, helpers, triggers, indexes
-- Safe to run on a fresh Supabase (Free) project.
-- =====================================================================

create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------
-- Private schema: never exposed through the Data API
-- ---------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from anon, authenticated;

-- Emails allowed to become administrators. Only rows in this table get
-- the admin role when they sign up / are created in the Supabase dashboard.
create table if not exists private.admin_allowlist (
  email text primary key check (email = lower(email))
);

-- ---------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------
create or replace function public.slugify(value text)
returns text
language sql
stable
set search_path = ''
as $$
  select trim(both '-' from regexp_replace(
           lower(extensions.unaccent(coalesce(value, ''))),
           '[^a-z0-9]+', '-', 'g'))
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Fills NEW.slug from NEW.<source column> (default "title") when empty and
-- makes it unique inside the table by appending -2, -3, ...
create or replace function public.ensure_unique_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  source_col text := coalesce(tg_argv[0], 'title');
  base_slug text;
  candidate text;
  n int := 1;
  taken boolean;
begin
  if new.slug is null or btrim(new.slug) = '' then
    base_slug := public.slugify(to_jsonb(new) ->> source_col);
  else
    base_slug := public.slugify(new.slug);
  end if;
  if base_slug is null or base_slug = '' then
    base_slug := 'item';
  end if;
  candidate := base_slug;
  loop
    execute format(
      'select exists(select 1 from %I.%I where slug = $1 and id is distinct from $2)',
      tg_table_schema, tg_table_name)
      into taken using candidate, new.id;
    exit when not taken;
    n := n + 1;
    candidate := base_slug || '-' || n;
  end loop;
  new.slug := candidate;
  return new;
end;
$$;

create or replace function public.estimate_reading_time(body text)
returns int
language sql
immutable
set search_path = ''
as $$
  select greatest(1, ceil(coalesce(array_length(regexp_split_to_array(btrim(coalesce(body, '')), '\s+'), 1), 0) / 200.0)::int)
$$;

-- ---------------------------------------------------------------------
-- 1. profiles  (one row per auth user; the admin row is the public profile)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  role text not null default 'user' check (role in ('admin', 'user')),
  full_name text not null default 'Rohit Kumar' check (char_length(full_name) <= 120),
  headline text check (char_length(headline) <= 300),
  intro text check (char_length(intro) <= 2000),
  about text check (char_length(about) <= 20000),
  education text check (char_length(education) <= 5000),
  university text check (char_length(university) <= 200),
  company text check (char_length(company) <= 200),
  work_experience text check (char_length(work_experience) <= 20000),
  career_journey text check (char_length(career_journey) <= 20000),
  goals text check (char_length(goals) <= 10000),
  interests text[] not null default '{}',
  location text check (char_length(location) <= 120),
  avatar_url text,
  resume_url text,
  github_url text,
  linkedin_url text,
  twitter_url text,
  website_url text,
  public_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Admin check used by every RLS policy. SECURITY DEFINER so it can read
-- profiles without recursive RLS evaluation.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Create a profile for every new auth user. Role is "admin" only when the
-- email is in private.admin_allowlist. Nobody can choose their own role.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_allowed boolean;
begin
  select exists(select 1 from private.admin_allowlist a where a.email = lower(new.email))
    into is_allowed;

  insert into public.profiles (id, email, role, full_name, headline, intro,
    university, education, company, interests, github_url, public_email)
  values (
    new.id,
    lower(new.email),
    case when is_allowed then 'admin' else 'user' end,
    'Rohit Kumar',
    'Data Engineer | Azure Databricks | PySpark | SQL | Big Data | Cloud Engineering',
    'I build scalable data pipelines, modern lakehouse architectures, and data-driven applications.',
    'NIT Nagaland',
    'B.Tech – Electronics & Instrumentation Engineering',
    'Tata Consultancy Services (TCS)',
    array['Azure Databricks','PySpark','Apache Spark','SQL','Delta Lake','Medallion Architecture',
          'Apache Kafka','Data Engineering','Big Data','Cloud Engineering','ETL / ELT','Data Pipeline Development'],
    'https://github.com/rohitkumar8873',
    lower(new.email)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Block role / email changes through the API. Only the database owner
-- (SQL editor / migrations) can change them.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if new.role is distinct from old.role then
      raise exception 'role cannot be changed through the API';
    end if;
    if new.id is distinct from old.id or new.email is distinct from old.email then
      raise exception 'id/email cannot be changed through the API';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------------------------------------------------------------------
-- 6. categories (shared by notes, blogs and projects)
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  slug text not null,
  kind text not null default 'note' check (kind in ('note', 'blog', 'project')),
  description text check (char_length(description) <= 500),
  color text check (color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, slug)
);

create or replace function public.categories_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.slug is null or btrim(new.slug) = '' then
    new.slug := public.slugify(new.name);
  else
    new.slug := public.slugify(new.slug);
  end if;
  return new;
end;
$$;

create trigger categories_slug before insert or update on public.categories
  for each row execute function public.categories_slug();
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
create index if not exists categories_kind_idx on public.categories (kind, sort_order);

-- ---------------------------------------------------------------------
-- 7. tags
-- ---------------------------------------------------------------------
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 50),
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.tags_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.slug := public.slugify(coalesce(nullif(btrim(new.slug), ''), new.name));
  return new;
end;
$$;
create trigger tags_slug before insert or update on public.tags
  for each row execute function public.tags_slug();
create trigger tags_updated_at before update on public.tags
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 2. projects
-- ---------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 2000),
  business_problem text check (char_length(business_problem) <= 20000),
  architecture text check (char_length(architecture) <= 20000),
  data_ingestion text check (char_length(data_ingestion) <= 20000),
  transformations text check (char_length(transformations) <= 20000),
  data_quality text check (char_length(data_quality) <= 20000),
  implementation text check (char_length(implementation) <= 50000),
  future_improvements text check (char_length(future_improvements) <= 20000),
  tech_stack text[] not null default '{}',
  screenshots text[] not null default '{}',
  architecture_diagram_url text,
  cover_image text,
  github_url text,
  demo_url text,
  category_id uuid references public.categories (id) on delete set null,
  is_featured boolean not null default false,
  is_published boolean not null default false,
  sort_order int not null default 0,
  -- GitHub sync metadata (filled automatically, never invented)
  source text not null default 'manual' check (source in ('manual', 'github')),
  github_repo_id bigint unique,
  github_full_name text,
  language text,
  topics text[] not null default '{}',
  stars int not null default 0 check (stars >= 0),
  forks int not null default 0 check (forks >= 0),
  github_pushed_at timestamptz,
  github_updated_at timestamptz,
  readme text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger projects_slug before insert or update of slug, title on public.projects
  for each row execute function public.ensure_unique_slug('title');
create trigger projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();
create index if not exists projects_public_idx on public.projects (is_published, is_featured desc, sort_order, github_pushed_at desc nulls last);
create index if not exists projects_category_idx on public.projects (category_id);

-- ---------------------------------------------------------------------
-- 3. skills
-- ---------------------------------------------------------------------
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 80),
  group_name text not null default 'Data Engineering' check (char_length(group_name) <= 80),
  level int check (level between 1 and 5),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger skills_updated_at before update on public.skills
  for each row execute function public.set_updated_at();
create index if not exists skills_group_idx on public.skills (group_name, sort_order);

-- ---------------------------------------------------------------------
-- 4. certifications
-- ---------------------------------------------------------------------
create table if not exists public.certifications (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  issuer text not null check (char_length(issuer) between 1 and 200),
  status text not null default 'earned' check (status in ('earned', 'in_progress', 'planned')),
  issue_date date,
  expiry_date date,
  credential_id text check (char_length(credential_id) <= 200),
  verification_url text,
  image_url text,
  description text check (char_length(description) <= 2000),
  is_published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expiry_date is null or issue_date is null or expiry_date >= issue_date)
);
create trigger certifications_updated_at before update on public.certifications
  for each row execute function public.set_updated_at();
create index if not exists certifications_public_idx on public.certifications (is_published, sort_order);

-- ---------------------------------------------------------------------
-- 5. notes
-- ---------------------------------------------------------------------
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 1 and 200),
  summary text check (char_length(summary) <= 1000),
  content text not null default '' check (char_length(content) <= 200000),
  cover_image text,
  category_id uuid references public.categories (id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  is_pinned boolean not null default false,
  reading_time int not null default 1,
  published_at timestamptz,
  search tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(summary, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(content, '')), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.content_publish_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.reading_time := public.estimate_reading_time(new.content);
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

create trigger notes_slug before insert or update of slug, title on public.notes
  for each row execute function public.ensure_unique_slug('title');
create trigger notes_publish before insert or update on public.notes
  for each row execute function public.content_publish_fields();
create trigger notes_updated_at before update on public.notes
  for each row execute function public.set_updated_at();
create index if not exists notes_public_idx on public.notes (status, is_pinned desc, published_at desc);
create index if not exists notes_category_idx on public.notes (category_id);
create index if not exists notes_search_idx on public.notes using gin (search);

-- ---------------------------------------------------------------------
-- 8. note_tags
-- ---------------------------------------------------------------------
create table if not exists public.note_tags (
  note_id uuid not null references public.notes (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (note_id, tag_id)
);
create index if not exists note_tags_tag_idx on public.note_tags (tag_id);

-- ---------------------------------------------------------------------
-- 9. blog_posts (+ blog_post_tags)
-- ---------------------------------------------------------------------
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 1 and 200),
  excerpt text check (char_length(excerpt) <= 1000),
  content text not null default '' check (char_length(content) <= 200000),
  cover_image text,
  category_id uuid references public.categories (id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  is_featured boolean not null default false,
  reading_time int not null default 1,
  published_at timestamptz,
  search tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(excerpt, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(content, '')), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger blog_posts_slug before insert or update of slug, title on public.blog_posts
  for each row execute function public.ensure_unique_slug('title');
create trigger blog_posts_publish before insert or update on public.blog_posts
  for each row execute function public.content_publish_fields();
create trigger blog_posts_updated_at before update on public.blog_posts
  for each row execute function public.set_updated_at();
create index if not exists blog_posts_public_idx on public.blog_posts (status, is_featured desc, published_at desc);
create index if not exists blog_posts_category_idx on public.blog_posts (category_id);
create index if not exists blog_posts_search_idx on public.blog_posts using gin (search);

create table if not exists public.blog_post_tags (
  post_id uuid not null references public.blog_posts (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, tag_id)
);
create index if not exists blog_post_tags_tag_idx on public.blog_post_tags (tag_id);

-- ---------------------------------------------------------------------
-- 10. contact_messages
-- ---------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  subject text check (char_length(subject) <= 200),
  message text not null check (char_length(message) between 5 and 5000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists contact_messages_created_idx on public.contact_messages (created_at desc);
create index if not exists contact_messages_email_idx on public.contact_messages (lower(email), created_at desc);

-- Simple abuse protection: max 3 messages per email per hour and
-- 200 messages per day overall (keeps the free database small).
create or replace function public.contact_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.contact_messages
      where lower(email) = lower(new.email) and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  if (select count(*) from public.contact_messages where created_at > now() - interval '1 day') >= 200 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  new.is_read := false;
  new.created_at := now();
  return new;
end;
$$;
create trigger contact_messages_rate_limit before insert on public.contact_messages
  for each row execute function public.contact_rate_limit();

-- ---------------------------------------------------------------------
-- 11. site_settings (single row, id = 1)
-- ---------------------------------------------------------------------
create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  site_title text not null default 'Rohit Kumar · Data Engineer',
  site_description text not null default 'Data Engineer portfolio: Azure Databricks, PySpark, SQL, Delta Lake and modern lakehouse architectures.',
  hero_greeting text not null default 'Hi, I''m Rohit Kumar.',
  hero_tagline text not null default 'I build scalable data pipelines, modern lakehouse architectures, and data-driven applications.',
  typing_phrases text[] not null default array['Azure Databricks pipelines','PySpark transformations','Delta Lake lakehouses','Medallion architectures','Kafka streaming ingestion'],
  github_username text not null default 'rohitkumar8873' check (github_username ~ '^[A-Za-z0-9-]{1,39}$'),
  show_github_stats boolean not null default true,
  auto_publish_synced_repos boolean not null default false,
  footer_text text default 'Built with Next.js, Supabase and Vercel — on free tiers.',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger site_settings_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();

-- =====================================================================
-- Migration 2: Row Level Security, grants, storage bucket, realtime
-- Public (anon) users: read published content + public profile only.
-- Admin (profiles.role = 'admin'): full CRUD.
-- =====================================================================

alter table public.profiles          enable row level security;
alter table public.projects          enable row level security;
alter table public.skills            enable row level security;
alter table public.certifications    enable row level security;
alter table public.notes             enable row level security;
alter table public.categories        enable row level security;
alter table public.tags              enable row level security;
alter table public.note_tags         enable row level security;
alter table public.blog_posts        enable row level security;
alter table public.blog_post_tags    enable row level security;
alter table public.contact_messages  enable row level security;
alter table public.site_settings     enable row level security;

-- ---------------- profiles ----------------
create policy "Public can read the admin (portfolio owner) profile"
  on public.profiles for select to anon, authenticated
  using (role = 'admin');
create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "Admin can update own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select public.is_admin()))
  with check (id = (select auth.uid()) and (select public.is_admin()));
-- No insert/delete policies: rows are created by the auth trigger only.

-- ---------------- projects ----------------
create policy "Public can read published projects"
  on public.projects for select to anon, authenticated
  using (is_published or (select public.is_admin()));
create policy "Admin manages projects"
  on public.projects for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------- skills ----------------
create policy "Public can read skills"
  on public.skills for select to anon, authenticated using (true);
create policy "Admin manages skills"
  on public.skills for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------- certifications ----------------
create policy "Public can read published certifications"
  on public.certifications for select to anon, authenticated
  using (is_published or (select public.is_admin()));
create policy "Admin manages certifications"
  on public.certifications for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------- notes ----------------
create policy "Public can read published notes"
  on public.notes for select to anon, authenticated
  using (status = 'published' or (select public.is_admin()));
create policy "Admin manages notes"
  on public.notes for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------- categories / tags ----------------
create policy "Public can read categories"
  on public.categories for select to anon, authenticated using (true);
create policy "Admin manages categories"
  on public.categories for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Public can read tags"
  on public.tags for select to anon, authenticated using (true);
create policy "Admin manages tags"
  on public.tags for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------- note_tags ----------------
create policy "Public can read tags of published notes"
  on public.note_tags for select to anon, authenticated
  using (exists (select 1 from public.notes n where n.id = note_id
                 and (n.status = 'published' or (select public.is_admin()))));
create policy "Admin manages note tags"
  on public.note_tags for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------- blog_posts / blog_post_tags ----------------
create policy "Public can read published blog posts"
  on public.blog_posts for select to anon, authenticated
  using (status = 'published' or (select public.is_admin()));
create policy "Admin manages blog posts"
  on public.blog_posts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Public can read tags of published posts"
  on public.blog_post_tags for select to anon, authenticated
  using (exists (select 1 from public.blog_posts b where b.id = post_id
                 and (b.status = 'published' or (select public.is_admin()))));
create policy "Admin manages blog post tags"
  on public.blog_post_tags for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------- contact_messages ----------------
create policy "Anyone can send a contact message"
  on public.contact_messages for insert to anon, authenticated
  with check (is_read = false);
create policy "Admin reads contact messages"
  on public.contact_messages for select to authenticated
  using ((select public.is_admin()));
create policy "Admin updates contact messages"
  on public.contact_messages for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admin deletes contact messages"
  on public.contact_messages for delete to authenticated
  using ((select public.is_admin()));

-- ---------------- site_settings ----------------
create policy "Public can read site settings"
  on public.site_settings for select to anon, authenticated using (true);
create policy "Admin updates site settings"
  on public.site_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Hide the generated search vectors from anon column-level? Not needed:
-- they only contain text that is already public for published rows.

-- =====================================================================
-- Storage: one public-read "media" bucket (images + resume PDF).
-- 5 MB per file; only images and PDF; only admin can write.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880,
        array['image/png','image/jpeg','image/webp','image/gif','application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Public can read media"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'media');
create policy "Admin can upload media"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()));
create policy "Admin can update media"
  on storage.objects for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin()))
  with check (bucket_id = 'media' and (select public.is_admin()));
create policy "Admin can delete media"
  on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));

-- =====================================================================
-- Realtime (optional, used only to auto-refresh open public pages).
-- RLS still applies: anonymous subscribers only receive published rows.
-- =====================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.notes, public.blog_posts, public.projects;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

-- =====================================================================
-- Migration 3: seed data (settings, admin allow-list, categories, skills)
-- No notes, blogs or projects are seeded: those come from the Admin
-- Dashboard and from the GitHub sync.
-- =====================================================================

-- The ONLY email that is granted the admin role.
insert into private.admin_allowlist (email)
values ('rohitkumarpiro2108@gmail.com')
on conflict do nothing;

-- If the admin user was created before this migration ran, promote it now.
insert into public.profiles (id, email, role)
select u.id, lower(u.email), 'admin'
from auth.users u
where lower(u.email) in (select email from private.admin_allowlist)
on conflict (id) do update set role = 'admin';

insert into public.site_settings (id) values (1) on conflict (id) do nothing;

-- Note categories
insert into public.categories (name, kind, sort_order, color) values
  ('Python', 'note', 1, '#3b82f6'),
  ('SQL', 'note', 2, '#06b6d4'),
  ('PySpark', 'note', 3, '#f97316'),
  ('Databricks', 'note', 4, '#ef4444'),
  ('Delta Lake', 'note', 5, '#14b8a6'),
  ('Apache Kafka', 'note', 6, '#a855f7'),
  ('DLT', 'note', 7, '#f43f5e'),
  ('Data Engineering', 'note', 8, '#8b5cf6'),
  ('System Design', 'note', 9, '#0ea5e9'),
  ('Data Modeling', 'note', 10, '#22c55e'),
  ('Interview Preparation', 'note', 11, '#eab308'),
  ('DSA', 'note', 12, '#64748b')
on conflict (kind, slug) do nothing;

-- Project categories
insert into public.categories (name, kind, sort_order, color) values
  ('Azure Databricks', 'project', 1, '#ef4444'),
  ('PySpark', 'project', 2, '#f97316'),
  ('SQL', 'project', 3, '#06b6d4'),
  ('Kafka', 'project', 4, '#a855f7'),
  ('Data Engineering', 'project', 5, '#8b5cf6'),
  ('Python', 'project', 6, '#3b82f6'),
  ('Big Data', 'project', 7, '#14b8a6'),
  ('Frontend', 'project', 8, '#ec4899')
on conflict (kind, slug) do nothing;

-- Blog categories
insert into public.categories (name, kind, sort_order, color) values
  ('Data Engineering', 'blog', 1, '#8b5cf6'),
  ('Databricks', 'blog', 2, '#ef4444'),
  ('Career', 'blog', 3, '#22c55e'),
  ('Tutorials', 'blog', 4, '#06b6d4')
on conflict (kind, slug) do nothing;

-- Skills taken from the stated professional interests (no levels invented)
insert into public.skills (name, group_name, sort_order) values
  ('Azure Databricks', 'Platforms', 1),
  ('Apache Spark', 'Processing', 2),
  ('PySpark', 'Processing', 3),
  ('SQL', 'Languages', 4),
  ('Python', 'Languages', 5),
  ('Delta Lake', 'Storage', 6),
  ('Medallion Architecture', 'Architecture', 7),
  ('Apache Kafka', 'Streaming', 8),
  ('ETL / ELT', 'Architecture', 9),
  ('Data Pipeline Development', 'Architecture', 10),
  ('Big Data', 'Processing', 11),
  ('Cloud Engineering', 'Platforms', 12)
on conflict (name) do nothing;

-- Certifications requested in the spec. They are created UNPUBLISHED with
-- status 'planned' so nothing is claimed publicly until the admin fills in
-- the real issue date / credential ID and publishes them.
insert into public.certifications (name, issuer, status, is_published, sort_order)
select v.name, 'Databricks', 'planned', false, v.ord
from (values
  ('Databricks Certified Data Engineer Associate', 1),
  ('Databricks Certified Data Engineer Professional', 2),
  ('Databricks Certified Data Analyst Associate', 3)
) as v(name, ord)
where not exists (select 1 from public.certifications c where c.name = v.name);

-- =====================================================================
-- Migration 4: GitHub project synchronization metadata
-- Keeps a snapshot of what GitHub said at the last sync so the admin can
-- see what changed and choose what to apply (manual edits are never
-- overwritten without confirmation).
-- =====================================================================
alter table public.projects
  add column if not exists key_features text check (char_length(key_features) <= 20000),
  add column if not exists default_branch text,
  add column if not exists languages jsonb not null default '{}'::jsonb,
  add column if not exists github_description text,
  add column if not exists readme_sha text,
  add column if not exists github_size_kb int;

create index if not exists projects_source_idx on public.projects (source);

-- Repositories the admin chose to hide from the "new repositories" list.
create table if not exists public.github_ignored_repos (
  github_repo_id bigint primary key,
  full_name text not null,
  created_at timestamptz not null default now()
);
alter table public.github_ignored_repos enable row level security;
create policy "Admin manages ignored repos"
  on public.github_ignored_repos for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- =====================================================================
-- Migration 5: explicit table privileges for the Data API roles.
-- Newer Supabase projects no longer grant table access to anon /
-- authenticated automatically. Row Level Security (migration 2) still
-- decides WHICH rows each role can see or change; these grants only let
-- the API reach the tables at all.
-- =====================================================================
grant usage on schema public to anon, authenticated;
grant usage on schema extensions to anon, authenticated;

-- Public (anonymous) visitors: read-only, plus sending contact messages.
grant select on
  public.profiles, public.projects, public.skills, public.certifications,
  public.notes, public.categories, public.tags, public.note_tags,
  public.blog_posts, public.blog_post_tags, public.site_settings
to anon;
grant insert on public.contact_messages to anon;

-- Signed-in users: full table access, restricted row-by-row by RLS
-- (only the admin passes the write policies).
grant select, insert, update, delete on
  public.profiles, public.projects, public.skills, public.certifications,
  public.notes, public.categories, public.tags, public.note_tags,
  public.blog_posts, public.blog_post_tags, public.site_settings,
  public.contact_messages, public.github_ignored_repos
to authenticated;

-- Helper / trigger functions.
grant execute on all functions in schema public to anon, authenticated;

-- =====================================================================
-- Migration 6: experience timeline, resume metadata, visitor suggestions,
-- privacy-friendly visitor analytics, LinkedIn link.
-- Safe to run more than once.
-- =====================================================================

-- ---------------- Experience (LinkedIn-style) ----------------
create table if not exists public.experiences (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 150),
  company text not null check (char_length(company) between 1 and 150),
  company_url text check (company_url is null or company_url ~* '^https?://'),
  logo_url text check (logo_url is null or logo_url ~* '^https?://'),
  employment_type text check (employment_type is null or employment_type in
    ('Full-time','Part-time','Internship','Contract','Freelance','Self-employed','Apprenticeship','Trainee')),
  location text check (location is null or char_length(location) <= 150),
  location_type text check (location_type is null or location_type in ('On-site','Hybrid','Remote')),
  start_date date not null,
  end_date date,
  is_current boolean not null default false,
  description text check (description is null or char_length(description) <= 10000),
  skills text[] not null default '{}',
  sort_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experiences_dates check (end_date is null or end_date >= start_date)
);
drop trigger if exists experiences_updated_at on public.experiences;
create trigger experiences_updated_at before update on public.experiences
  for each row execute function public.set_updated_at();
create index if not exists experiences_order_idx on public.experiences (is_current desc, start_date desc);

alter table public.experiences enable row level security;
drop policy if exists "Public can read published experience" on public.experiences;
create policy "Public can read published experience"
  on public.experiences for select to anon, authenticated
  using (is_published or (select public.is_admin()));
drop policy if exists "Admin manages experience" on public.experiences;
create policy "Admin manages experience"
  on public.experiences for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------- Resume metadata ----------------
alter table public.profiles add column if not exists resume_updated_at timestamptz;
alter table public.profiles add column if not exists resume_filename text;

-- ---------------- Visitor suggestions on notes / blogs / projects ----------------
create table if not exists public.suggestions (
  id uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('note','blog','project')),
  content_id uuid not null,
  content_title text,
  content_slug text,
  name text not null check (char_length(name) between 1 and 120),
  email text check (email is null or char_length(email) <= 254),
  message text not null check (char_length(message) between 5 and 3000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists suggestions_created_idx on public.suggestions (created_at desc);
create index if not exists suggestions_content_idx on public.suggestions (content_type, content_id);

-- Validates the target is published content, fills title/slug, rate-limits.
create or replace function public.suggestion_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t text; s text;
begin
  if new.content_type = 'note' then
    select title, slug into t, s from public.notes where id = new.content_id and status = 'published';
  elsif new.content_type = 'blog' then
    select title, slug into t, s from public.blog_posts where id = new.content_id and status = 'published';
  else
    select title, slug into t, s from public.projects where id = new.content_id and is_published;
  end if;
  if t is null then
    raise exception 'content_not_found' using errcode = 'P0001';
  end if;
  if new.email is not null and (select count(*) from public.suggestions
      where lower(email) = lower(new.email) and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  if (select count(*) from public.suggestions where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  new.content_title := t;
  new.content_slug := s;
  new.is_read := false;
  new.created_at := now();
  return new;
end;
$$;
drop trigger if exists suggestions_before_insert on public.suggestions;
create trigger suggestions_before_insert before insert on public.suggestions
  for each row execute function public.suggestion_before_insert();

alter table public.suggestions enable row level security;
drop policy if exists "Anyone can send a suggestion" on public.suggestions;
create policy "Anyone can send a suggestion"
  on public.suggestions for insert to anon, authenticated
  with check (is_read = false);
drop policy if exists "Admin reads suggestions" on public.suggestions;
create policy "Admin reads suggestions"
  on public.suggestions for select to authenticated using ((select public.is_admin()));
drop policy if exists "Admin updates suggestions" on public.suggestions;
create policy "Admin updates suggestions"
  on public.suggestions for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Admin deletes suggestions" on public.suggestions;
create policy "Admin deletes suggestions"
  on public.suggestions for delete to authenticated using ((select public.is_admin()));

-- ---------------- Visitor analytics (no cookies, no personal data) ----------------
-- A visitor is a random id kept in the browser's localStorage. Only daily
-- aggregates are stored, so the tables stay tiny on the free plan.
create table if not exists public.analytics_daily (
  day date not null,
  path text not null,
  views int not null default 0,
  primary key (day, path)
);
create table if not exists public.analytics_visitors (
  visitor_id uuid primary key,
  first_seen date not null default current_date,
  last_seen date not null default current_date
);
create table if not exists public.analytics_visitor_days (
  day date not null,
  visitor_id uuid not null,
  primary key (day, visitor_id)
);
alter table public.analytics_daily enable row level security;
alter table public.analytics_visitors enable row level security;
alter table public.analytics_visitor_days enable row level security;
drop policy if exists "Admin reads analytics" on public.analytics_daily;
create policy "Admin reads analytics" on public.analytics_daily for select to authenticated using ((select public.is_admin()));
drop policy if exists "Admin reads visitors" on public.analytics_visitors;
create policy "Admin reads visitors" on public.analytics_visitors for select to authenticated using ((select public.is_admin()));
drop policy if exists "Admin reads visitor days" on public.analytics_visitor_days;
create policy "Admin reads visitor days" on public.analytics_visitor_days for select to authenticated using ((select public.is_admin()));

-- The only write path: records one page view. Public pages call it.
create or replace function public.track_view(p_path text, p_visitor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d date := (now() at time zone 'Asia/Kolkata')::date;
  clean text := left(split_part(coalesce(p_path, '/'), '?', 1), 200);
begin
  if clean !~ '^/' or clean like '/admin%' or clean like '/api%' or clean like '/auth%' then
    return;
  end if;
  insert into public.analytics_daily (day, path, views) values (d, clean, 1)
    on conflict (day, path) do update set views = public.analytics_daily.views + 1;
  if p_visitor is not null then
    insert into public.analytics_visitors (visitor_id, first_seen, last_seen) values (p_visitor, d, d)
      on conflict (visitor_id) do update set last_seen = excluded.last_seen;
    insert into public.analytics_visitor_days (day, visitor_id) values (d, p_visitor)
      on conflict do nothing;
  end if;
end;
$$;
revoke all on function public.track_view(text, uuid) from public;
grant execute on function public.track_view(text, uuid) to anon, authenticated;

-- ---------------- Grants (new projects don't auto-grant) ----------------
grant select on public.experiences to anon;
grant insert on public.suggestions to anon;
grant select, insert, update, delete on public.experiences, public.suggestions to authenticated;
grant select on public.analytics_daily, public.analytics_visitors, public.analytics_visitor_days to authenticated;

-- ---------------- LinkedIn ----------------
update public.profiles
   set linkedin_url = 'https://www.linkedin.com/in/rohit-kumar-663684250/'
 where role = 'admin' and coalesce(linkedin_url, '') = '';

-- ---------------- Analytics summary for the admin dashboard ----------------
-- security invoker: RLS lets only the admin read the underlying tables.
create or replace function public.analytics_summary(p_days int default 30)
returns json
language sql
stable
security invoker
set search_path = ''
as $$
  with today as (select (now() at time zone 'Asia/Kolkata')::date as d),
  days as (
    select generate_series((select d from today) - (least(greatest(p_days, 1), 366) - 1), (select d from today), interval '1 day')::date as day
  )
  select json_build_object(
    'today', (select d from today),
    'views_today', (select coalesce(sum(views), 0) from public.analytics_daily where day = (select d from today)),
    'views_7d', (select coalesce(sum(views), 0) from public.analytics_daily where day > (select d from today) - 7),
    'views_30d', (select coalesce(sum(views), 0) from public.analytics_daily where day > (select d from today) - 30),
    'views_total', (select coalesce(sum(views), 0) from public.analytics_daily),
    'visitors_today', (select count(*) from public.analytics_visitor_days where day = (select d from today)),
    'visitors_7d', (select count(distinct visitor_id) from public.analytics_visitor_days where day > (select d from today) - 7),
    'visitors_30d', (select count(distinct visitor_id) from public.analytics_visitor_days where day > (select d from today) - 30),
    'visitors_total', (select count(*) from public.analytics_visitors),
    'tracking_since', (select min(day) from public.analytics_daily),
    'daily', (
      select json_agg(json_build_object(
        'day', ds.day,
        'views', coalesce((select sum(views) from public.analytics_daily a where a.day = ds.day), 0),
        'visitors', (select count(*) from public.analytics_visitor_days v where v.day = ds.day)
      ) order by ds.day)
      from days ds
    ),
    'top_pages', (
      select coalesce(json_agg(t), '[]'::json) from (
        select path, sum(views)::int as views from public.analytics_daily
        where day > (select d from today) - least(greatest(p_days, 1), 366)
        group by path order by sum(views) desc, path limit 15
      ) t
    )
  );
$$;
revoke all on function public.analytics_summary(int) from public, anon;
grant execute on function public.analytics_summary(int) to authenticated;

-- =====================================================================
-- Migration 7: note folders + chapters, and an "editor" role.
--   role 'admin'  = super admin (the portfolio owner): full control.
--   role 'editor' = can create and update their OWN notes, blog posts and
--                   projects (and publish them). Cannot delete, cannot
--                   feature/pin, cannot touch settings, profile, team,
--                   messages, suggestions, visitors or GitHub sync.
-- Safe to run more than once.
-- =====================================================================

-- ---------------- Roles ----------------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'editor', 'user'));

alter table private.admin_allowlist add column if not exists role text not null default 'admin';
alter table private.admin_allowlist drop constraint if exists admin_allowlist_role_check;
alter table private.admin_allowlist add constraint admin_allowlist_role_check check (role in ('admin', 'editor'));
alter table private.admin_allowlist add column if not exists display_name text;

create or replace function public.is_editor()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'editor')
$$;
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor'))
$$;
create or replace function public.my_role()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role from public.profiles p where p.id = (select auth.uid())), 'anon')
$$;
revoke all on function public.is_editor(), public.is_staff(), public.my_role() from public;
grant execute on function public.is_editor(), public.is_staff(), public.my_role() to anon, authenticated;

-- New users: role comes from the allowlist. Editors get a minimal profile
-- (their own name), never the owner's portfolio text.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  allowed_role text;
  display text;
begin
  select a.role, a.display_name into allowed_role, display
    from private.admin_allowlist a where a.email = lower(new.email);

  if allowed_role = 'admin' then
    insert into public.profiles (id, email, role, full_name, headline, intro,
      university, education, company, interests, github_url, public_email)
    values (
      new.id, lower(new.email), 'admin', 'Rohit Kumar',
      'Data Engineer | Azure Databricks | PySpark | SQL | Big Data | Cloud Engineering',
      'I build scalable data pipelines, modern lakehouse architectures, and data-driven applications.',
      'NIT Nagaland', 'B.Tech – Electronics & Instrumentation Engineering', 'Tata Consultancy Services (TCS)',
      array['Azure Databricks','PySpark','Apache Spark','SQL','Delta Lake','Medallion Architecture',
            'Apache Kafka','Data Engineering','Big Data','Cloud Engineering','ETL / ELT','Data Pipeline Development'],
      'https://github.com/rohitkumar8873', lower(new.email))
    on conflict (id) do nothing;
  else
    insert into public.profiles (id, email, role, full_name)
    values (new.id, lower(new.email), coalesce(allowed_role, 'user'),
            coalesce(nullif(display, ''), split_part(new.email, '@', 1)))
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;

-- Team management (super admin only). Works whether or not the user
-- already exists in Authentication.
create or replace function public.add_editor(p_email text, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare e text := lower(btrim(p_email));
begin
  if not public.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid_email' using errcode = 'P0001'; end if;
  if exists (select 1 from private.admin_allowlist where email = e and role = 'admin')
     or exists (select 1 from public.profiles where email = e and role = 'admin') then
    raise exception 'is_super_admin' using errcode = 'P0001';
  end if;
  insert into private.admin_allowlist (email, role, display_name) values (e, 'editor', nullif(btrim(p_name), ''))
    on conflict (email) do update set role = 'editor', display_name = excluded.display_name;
  update public.profiles set role = 'editor',
         full_name = coalesce(nullif(btrim(p_name), ''), full_name)
   where email = e;
end;
$$;

create or replace function public.remove_editor(p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare e text := lower(btrim(p_email));
begin
  if not public.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  delete from private.admin_allowlist where email = e and role = 'editor';
  update public.profiles set role = 'user' where email = e and role = 'editor';
end;
$$;

create or replace function public.list_team()
returns table (email text, role text, display_name text, has_account boolean, user_id uuid)
language sql stable security definer set search_path = '' as $$
  select a.email, a.role, coalesce(p.full_name, a.display_name), p.id is not null, p.id
    from private.admin_allowlist a
    left join public.profiles p on p.email = a.email
   where public.is_admin()
   order by (a.role = 'admin') desc, a.email
$$;
revoke all on function public.add_editor(text, text), public.remove_editor(text), public.list_team() from public, anon;
grant execute on function public.add_editor(text, text), public.remove_editor(text), public.list_team() to authenticated;

-- Staff can see each other's names (for "By …" lines in the admin panel).
drop policy if exists "Staff can read staff profiles" on public.profiles;
create policy "Staff can read staff profiles"
  on public.profiles for select to authenticated
  using ((select public.is_staff()) and role in ('admin', 'editor'));
-- Editors may update their own name and photo (role/email stay locked by trigger).
drop policy if exists "Editor can update own profile" on public.profiles;
create policy "Editor can update own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select public.is_editor()))
  with check (id = (select auth.uid()) and (select public.is_editor()));

-- Slug uniqueness must see every row, even rows RLS hides from an editor.
alter function public.ensure_unique_slug() security definer;

-- ---------------- Note folders + chapters ----------------
create table if not exists public.note_folders (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique,
  description text check (description is null or char_length(description) <= 1000),
  sort_order int not null default 0,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists note_folders_slug on public.note_folders;
create trigger note_folders_slug before insert or update of slug, name on public.note_folders
  for each row execute function public.ensure_unique_slug('name');
drop trigger if exists note_folders_updated_at on public.note_folders;
create trigger note_folders_updated_at before update on public.note_folders
  for each row execute function public.set_updated_at();

alter table public.notes add column if not exists folder_id uuid references public.note_folders (id) on delete set null;
alter table public.notes add column if not exists chapter_number int check (chapter_number is null or chapter_number between 0 and 9999);
create index if not exists notes_folder_idx on public.notes (folder_id, chapter_number);

alter table public.note_folders enable row level security;
drop policy if exists "Public can read folders" on public.note_folders;
create policy "Public can read folders" on public.note_folders for select to anon, authenticated using (true);
drop policy if exists "Admin manages folders" on public.note_folders;
create policy "Admin manages folders" on public.note_folders for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Editors create folders" on public.note_folders;
create policy "Editors create folders" on public.note_folders for insert to authenticated
  with check ((select public.is_editor()) and created_by = (select auth.uid()));
drop policy if exists "Editors update own folders" on public.note_folders;
create policy "Editors update own folders" on public.note_folders for update to authenticated
  using ((select public.is_editor()) and created_by = (select auth.uid()))
  with check ((select public.is_editor()) and created_by = (select auth.uid()));

-- ---------------- Authorship on notes, blog posts, projects ----------------
alter table public.notes add column if not exists author_id uuid references public.profiles (id) on delete set null;
alter table public.notes add column if not exists author_name text;
alter table public.blog_posts add column if not exists author_id uuid references public.profiles (id) on delete set null;
alter table public.blog_posts add column if not exists author_name text;
alter table public.projects add column if not exists author_id uuid references public.profiles (id) on delete set null;
alter table public.projects add column if not exists author_name text;

update public.notes set author_id = (select id from public.profiles where role = 'admin' order by created_at limit 1) where author_id is null;
update public.blog_posts set author_id = (select id from public.profiles where role = 'admin' order by created_at limit 1) where author_id is null;
update public.projects set author_id = (select id from public.profiles where role = 'admin' order by created_at limit 1) where author_id is null;

-- Sets the author on insert, keeps it on update, and stops editors from
-- featuring/pinning or taking over someone else's row.
create or replace function public.content_author_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  editor boolean := public.is_editor();
begin
  if tg_op = 'INSERT' then
    if editor or new.author_id is null then
      new.author_id := auth.uid();
    end if;
  else
    new.author_id := old.author_id;
  end if;
  if editor then
    if tg_table_name = 'notes' then
      new.is_pinned := case when tg_op = 'INSERT' then false else old.is_pinned end;
    else
      new.is_featured := case when tg_op = 'INSERT' then false else old.is_featured end;
    end if;
  end if;
  new.author_name := (select p.full_name from public.profiles p where p.id = new.author_id);
  return new;
end;
$$;
drop trigger if exists notes_author on public.notes;
create trigger notes_author before insert or update on public.notes for each row execute function public.content_author_guard();
drop trigger if exists blog_posts_author on public.blog_posts;
create trigger blog_posts_author before insert or update on public.blog_posts for each row execute function public.content_author_guard();
drop trigger if exists projects_author on public.projects;
create trigger projects_author before insert or update on public.projects for each row execute function public.content_author_guard();
update public.notes set author_name = (select full_name from public.profiles p where p.id = author_id) where author_name is null;
update public.blog_posts set author_name = (select full_name from public.profiles p where p.id = author_id) where author_name is null;
update public.projects set author_name = (select full_name from public.profiles p where p.id = author_id) where author_name is null;

-- Editor policies: read, create and update their own rows. No delete.
do $$
declare t text;
begin
  foreach t in array array['notes', 'blog_posts', 'projects'] loop
    execute format('drop policy if exists "Editors read own" on public.%I', t);
    execute format('create policy "Editors read own" on public.%I for select to authenticated using ((select public.is_editor()) and author_id = (select auth.uid()))', t);
    execute format('drop policy if exists "Editors create own" on public.%I', t);
    execute format('create policy "Editors create own" on public.%I for insert to authenticated with check ((select public.is_editor()))', t);
    execute format('drop policy if exists "Editors update own" on public.%I', t);
    execute format('create policy "Editors update own" on public.%I for update to authenticated using ((select public.is_editor()) and author_id = (select auth.uid())) with check ((select public.is_editor()) and author_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Tags on their own notes / posts.
drop policy if exists "Editors create tags" on public.tags;
create policy "Editors create tags" on public.tags for insert to authenticated with check ((select public.is_editor()));
drop policy if exists "Editors manage own note tags" on public.note_tags;
create policy "Editors manage own note tags" on public.note_tags for all to authenticated
  using ((select public.is_editor()) and exists (select 1 from public.notes n where n.id = note_id and n.author_id = (select auth.uid())))
  with check ((select public.is_editor()) and exists (select 1 from public.notes n where n.id = note_id and n.author_id = (select auth.uid())));
drop policy if exists "Editors manage own post tags" on public.blog_post_tags;
create policy "Editors manage own post tags" on public.blog_post_tags for all to authenticated
  using ((select public.is_editor()) and exists (select 1 from public.blog_posts b where b.id = post_id and b.author_id = (select auth.uid())))
  with check ((select public.is_editor()) and exists (select 1 from public.blog_posts b where b.id = post_id and b.author_id = (select auth.uid())));

-- Uploads for their content (images and PDFs). Replacing / deleting files stays with the super admin.
drop policy if exists "Editors can upload content media" on storage.objects;
create policy "Editors can upload content media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_editor())
              and (storage.foldername(name))[1] in ('notes', 'blogs', 'projects'));

-- ---------------- Grants ----------------
grant select on public.note_folders to anon;
grant select, insert, update, delete on public.note_folders to authenticated;

-- =====================================================================
-- Migration 8: more project write-up sections + custom sections
-- In scope, Out of scope, Assumptions, Phases, Security notes and
-- Project structure (filled from a GitHub README when it has them),
-- plus any number of custom sections the admin adds by hand.
-- Safe to run more than once.
-- =====================================================================

alter table public.projects
  add column if not exists in_scope text check (char_length(in_scope) <= 20000),
  add column if not exists out_of_scope text check (char_length(out_of_scope) <= 20000),
  add column if not exists assumptions text check (char_length(assumptions) <= 20000),
  add column if not exists phases text check (char_length(phases) <= 50000),
  add column if not exists security_notes text check (char_length(security_notes) <= 20000),
  add column if not exists project_structure text check (char_length(project_structure) <= 20000),
  add column if not exists custom_sections jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'projects_custom_sections_shape') then
    alter table public.projects
      add constraint projects_custom_sections_shape check (
        jsonb_typeof(custom_sections) = 'array'
        and jsonb_array_length(custom_sections) <= 20
        and pg_column_size(custom_sections) <= 300000
      );
  end if;
end $$;

