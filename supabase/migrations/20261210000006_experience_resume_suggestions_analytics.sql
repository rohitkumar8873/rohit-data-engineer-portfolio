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
