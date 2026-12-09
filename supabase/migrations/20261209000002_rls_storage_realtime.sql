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
