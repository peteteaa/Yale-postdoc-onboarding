-- Feature flags: switches OPA staff flip on /admin/features to show or hide
-- parts of the site for everyone. For now, the IDP builder's 6-month and
-- annual IDPs. Everyone signed in (guests too) can read them, since the pages
-- they change are theirs; only admins can change them.
--
-- Apply with: supabase migration up --linked

create table public.feature_flags (
  -- Keep in sync with FEATURE_FLAGS in frontend/src/data/features.ts.
  id text primary key check (id in ('idp_six_month', 'idp_annual')),
  enabled boolean not null,
  updated_at timestamptz not null default now()
);

create function public.feature_flags_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger feature_flags_touch_updated_at
before update on public.feature_flags
for each row execute function public.feature_flags_touch_updated_at();

alter table public.feature_flags enable row level security;

revoke all on public.feature_flags from anon;

create policy "Signed-in users can read feature flags"
on public.feature_flags for select
to authenticated
using (true);

-- Only switching existing flags on or off: no policy to add or remove them.
create policy "Admins can change feature flags"
on public.feature_flags for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

-- Both start on, so the IDP builder shows all three IDPs until staff hide one.
insert into public.feature_flags (id, enabled) values
  ('idp_six_month', true),
  ('idp_annual', true);
