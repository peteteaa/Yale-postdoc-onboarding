-- How far each postdoc is with each workbook section (done, in progress or not
-- started), for the admin Completion overview.
--
-- OPA staff can't read workbook answers (see
-- 20261116000000_workbook_answers.sql), and the rules for when a section is
-- done live in the app (sectionStatus in frontend/src/data/workbook.ts). So
-- the app saves each section's status here whenever its answers save, and
-- fixes any that are out of date when the postdoc opens the workbook.
--
-- Postdocs read and write only their own rows. Admins (public.is_admin()) can
-- read everyone's but not change them. Guests ("Continue as guest") don't
-- save a status. Sections without a row haven't been started.
--
-- Also counts saving workbook answers as activity ("Last active" on the
-- overview).
--
-- Apply with: supabase migration up --linked

create table public.workbook_progress (
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  -- A section id from frontend/src/data/workbook.ts, e.g. "self-reflection".
  section_id text not null check (section_id ~ '^[a-z0-9-]{1,100}$'),
  -- Keep in sync with SectionStatus in frontend/src/data/workbook.ts.
  status text not null check (status in ('done', 'in-progress', 'not-started')),
  updated_at timestamptz not null default now(),
  primary key (user_id, section_id)
);

create function public.workbook_progress_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger workbook_progress_touch_updated_at
before update on public.workbook_progress
for each row execute function public.workbook_progress_touch_updated_at();

alter table public.workbook_progress enable row level security;

revoke all on public.workbook_progress from anon;
grant select, insert, update on public.workbook_progress to authenticated;

create policy "Postdocs see their own workbook progress, admins see everyone's"
on public.workbook_progress for select
to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "Postdocs add their own workbook progress"
on public.workbook_progress for insert
to authenticated
with check (user_id = (select auth.uid()) and not (select public.is_guest()));

create policy "Postdocs change their own workbook progress"
on public.workbook_progress for update
to authenticated
using (user_id = (select auth.uid()) and not (select public.is_guest()))
with check (user_id = (select auth.uid()));

-- Saving workbook answers counts as activity.
create function public.workbook_answers_touch_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Runs as the postdoc, so row-level security limits it to their profile.
  -- The profiles trigger sets the time. Does nothing until they have one.
  update public.profiles
  set last_active_at = now()
  where user_id = (select auth.uid());
  return null;
end;
$$;

-- Once per save, not once per answer.
create trigger workbook_answers_touch_profile
after insert or update or delete on public.workbook_answers
for each statement execute function public.workbook_answers_touch_profile();
