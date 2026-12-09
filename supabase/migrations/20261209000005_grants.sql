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
