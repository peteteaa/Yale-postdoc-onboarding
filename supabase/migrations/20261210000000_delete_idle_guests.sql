-- Deletes guest accounts ("Continue as guest": Supabase anonymous users) once
-- they've gone unused for 30 days, so they don't pile up in the dashboard's
-- user list. Nobody can get back into a guest account after signing out, and
-- the admin overview never lists guests, so nothing anyone can reach is lost.
--
-- Unused means made over 30 days ago, with no session signed in or refreshed
-- in the last 30 days. Not last_sign_in_at alone: it doesn't change while a
-- guest keeps using the same session.
--
-- Deleting the auth.users row also removes anything the guest saved:
-- workbook_answers and the other tables reference it with on delete cascade
-- (see 20261201000000_delete_account.sql).
--
-- The job is named, so running this again replaces it instead of adding a
-- second one.
--
-- Apply with: supabase migration up --remote

create extension if not exists pg_cron with schema pg_catalog;

-- Every day at 08:00 UTC (3 or 4 am in New Haven).
select cron.schedule(
  'delete-idle-guests',
  '0 8 * * *',
  $$
  delete from auth.users as u
  where u.is_anonymous
    and u.created_at < now() - interval '30 days'
    and not exists (
      select 1
      from auth.sessions as s
      where s.user_id = u.id
        and greatest(s.updated_at, s.refreshed_at) > now() - interval '30 days'
    )
  $$
);
