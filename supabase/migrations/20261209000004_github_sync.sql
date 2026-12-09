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
