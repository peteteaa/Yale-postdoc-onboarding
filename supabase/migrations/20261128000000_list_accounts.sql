-- Everyone who has signed up, for the admin Completion overview. Without this,
-- the overview only lists postdocs who've added their appointment details in
-- Settings (public.profiles), so OPA can't see who signed up and stopped there.
--
-- Signed-in users can't read auth.users, so this runs as its owner. It returns
-- nothing unless the caller is an admin (public.is_admin()).
--
-- Left out: guests ("Continue as guest", Supabase anonymous users), deleted
-- accounts, and emails that asked for a sign-in link but never used it.
--
-- Apply with: supabase migration up --linked

create function public.list_accounts()
returns table (
  user_id uuid,
  email text,
  -- The name they gave when they created their account, or ''.
  full_name text,
  -- OPA staff, who aren't postdocs.
  is_admin boolean,
  last_sign_in_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    u.id,
    coalesce(u.email, ''),
    coalesce(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
    coalesce(u.raw_app_meta_data ->> 'role' = 'admin', false),
    u.last_sign_in_at
  from auth.users as u
  where (select public.is_admin())
    and not u.is_anonymous
    and u.deleted_at is null
    and u.last_sign_in_at is not null
  order by u.created_at
$$;

revoke execute on function public.list_accounts() from public, anon;
grant execute on function public.list_accounts() to authenticated;
