-- Postdoc Orientation sessions: the dates OPA staff list on
-- /admin/orientation. Each postdoc's first-year plan uses the first session on
-- or after their start date, and counts two workbook steps from it. Past
-- sessions stay, so postdocs who already went keep their plan's dates.
-- Everyone signed in (guests too) can read them; only admins can add or
-- remove them.
--
-- Apply with: supabase migration up --linked

create table public.orientation_sessions (
  date date primary key,
  created_at timestamptz not null default now()
);

alter table public.orientation_sessions enable row level security;

revoke all on public.orientation_sessions from anon;

create policy "Signed-in users can read orientation sessions"
on public.orientation_sessions for select
to authenticated
using (true);

create policy "Admins can add orientation sessions"
on public.orientation_sessions for insert
to authenticated
with check ((select public.is_admin()));

create policy "Admins can remove orientation sessions"
on public.orientation_sessions for delete
to authenticated
using ((select public.is_admin()));
