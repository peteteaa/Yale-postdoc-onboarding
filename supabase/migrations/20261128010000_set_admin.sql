-- Lets OPA staff make someone else an admin, or take it away, from the Staff
-- page (/admin/staff) instead of the Supabase dashboard.
--
-- The admin role is "role": "admin" in the account's app_metadata (see
-- 20261105000000_live_admin_check.sql). Signed-in users can't write
-- app_metadata, so public.set_admin() runs as its owner. Everything that
-- decides whether the change is allowed happens here in the database, so it
-- holds however it's called:
--
--   - only admins (public.is_admin()) can change anyone
--   - you can't remove your own admin access, so there's always at least one
--     admin and nobody locks themselves out
--   - guests ("Continue as guest", anonymous users) can't be made admins
--
-- Every change is written to public.admin_role_changes, which only the
-- dashboard can read.
--
-- Apply with: supabase migration up --linked

create table public.admin_role_changes (
  id bigint generated always as identity primary key,
  changed_at timestamptz not null default now(),
  -- Who made the change. Emails are copied so the record survives deleted
  -- accounts.
  changed_by uuid references auth.users (id) on delete set null,
  changed_by_email text not null,
  -- Whose access changed.
  user_id uuid references auth.users (id) on delete set null,
  user_email text not null,
  -- true: made an admin. false: admin access removed.
  made_admin boolean not null
);

alter table public.admin_role_changes enable row level security;
-- No policies: only set_admin() (as the table owner) writes it, and only the
-- dashboard reads it.
revoke all on public.admin_role_changes from anon, authenticated;

create function public.set_admin(target uuid, make_admin boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  target_email text;
  target_is_guest boolean;
begin
  -- The app turns these error codes (class YA) into messages.
  if not public.is_admin() then
    raise exception 'Only admins can change who is an admin.'
      using errcode = 'YA001';
  end if;
  if target is null or make_admin is null then
    raise exception 'Choose an account.' using errcode = 'YA003';
  end if;
  if target = caller and not make_admin then
    raise exception 'You can''t remove your own admin access.'
      using errcode = 'YA002';
  end if;

  -- Lock the row so two admins changing the same person don't interleave.
  select u.email, u.is_anonymous
  into target_email, target_is_guest
  from auth.users as u
  where u.id = target and u.deleted_at is null
  for update;
  if not found then
    raise exception 'That account no longer exists.' using errcode = 'YA003';
  end if;
  if make_admin and target_is_guest then
    raise exception 'Guest accounts can''t be admins.' using errcode = 'YA004';
  end if;

  -- Merge into app_metadata so the provider details Supabase keeps there stay.
  update auth.users
  set raw_app_meta_data = case
    when make_admin
      then coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
    else coalesce(raw_app_meta_data, '{}'::jsonb) - 'role'
  end
  where id = target;

  insert into public.admin_role_changes
    (changed_by, changed_by_email, user_id, user_email, made_admin)
  values (
    caller,
    coalesce((select u.email from auth.users as u where u.id = caller), ''),
    target,
    coalesce(target_email, ''),
    make_admin
  );
end;
$$;

revoke execute on function public.set_admin(uuid, boolean) from public, anon;
grant execute on function public.set_admin(uuid, boolean) to authenticated;
