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
