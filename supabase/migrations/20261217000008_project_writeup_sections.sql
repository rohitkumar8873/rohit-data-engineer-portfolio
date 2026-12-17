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
