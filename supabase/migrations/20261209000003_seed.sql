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
