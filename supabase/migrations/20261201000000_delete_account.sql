-- Lets OPA staff delete a postdoc's account from their page in the Completion
-- overview (/admin/overview/[userId]) instead of the Supabase dashboard.
--
-- Signed-in users can't delete rows in auth.users, so public.delete_account()
-- runs as its owner. Everything that decides whether the delete is allowed
-- happens here in the database, so it holds however it's called:
--
--   - only admins (public.is_admin()) can delete anyone
--   - you can't delete your own account
--   - you can't delete an admin: remove their admin access first (see
--     20261128010000_set_admin.sql), so an admin is never deleted by accident
--
-- Deleting the auth.users row removes everything the app keeps about them:
-- profiles, checklist_progress, workbook_answers, idp_answers and
-- workbook_progress all reference it with on delete cascade.
--
-- Every delete is written to public.account_deletions, which only the
-- dashboard can read.
--
-- Apply with: supabase migration up --remote

create table public.account_deletions (
  id bigint generated always as identity primary key,
  deleted_at timestamptz not null default now(),
  -- Who was deleted. No foreign key: the account is gone. The email and name
  -- are copied so the record says who it was.
  user_id uuid not null,
  user_email text not null,
  user_full_name text not null,
  -- Who deleted them. The email is copied so the record survives their own
  -- account being deleted.
  deleted_by uuid references auth.users (id) on delete set null,
  deleted_by_email text not null
);

alter table public.account_deletions enable row level security;
-- No policies: only delete_account() (as the table owner) writes it, and only
-- the dashboard reads it.
revoke all on public.account_deletions from anon, authenticated;

create function public.delete_account(target uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  target_email text;
  target_is_admin boolean;
  target_name text;
begin
  -- The app turns these error codes (class YA) into messages.
  if not public.is_admin() then
    raise exception 'Only admins can delete accounts.'
      using errcode = 'YA001';
  end if;
  if target is null then
    raise exception 'Choose an account.' using errcode = 'YA003';
  end if;
  if target = caller then
    raise exception 'You can''t delete your own account.'
      using errcode = 'YA005';
  end if;

  -- Lock the row so two admins deleting the same person, or one deleting them
  -- while another makes them an admin, don't interleave.
  select
    u.email,
    coalesce(u.raw_app_meta_data ->> 'role', '') = 'admin',
    coalesce(
      (select p.full_name from public.profiles as p where p.user_id = u.id),
      u.raw_user_meta_data ->> 'full_name',
      ''
    )
  into target_email, target_is_admin, target_name
  from auth.users as u
  where u.id = target and u.deleted_at is null
  for update of u;
  if not found then
    raise exception 'That account no longer exists.' using errcode = 'YA003';
  end if;
  if target_is_admin then
    raise exception 'Remove their admin access first.' using errcode = 'YA006';
  end if;

  insert into public.account_deletions
    (user_id, user_email, user_full_name, deleted_by, deleted_by_email)
  values (
    target,
    coalesce(target_email, ''),
    target_name,
    caller,
    coalesce((select u.email from auth.users as u where u.id = caller), '')
  );

  delete from auth.users where id = target;
end;
$$;

revoke execute on function public.delete_account(uuid) from public, anon;
grant execute on function public.delete_account(uuid) to authenticated;
