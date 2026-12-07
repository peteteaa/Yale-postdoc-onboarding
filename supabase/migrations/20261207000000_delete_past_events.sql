-- Deletes published events once they're over, so OPA staff don't have to
-- clear them out of /admin/events. An event is over when its date and end
-- time (midnight after its date when there's no end time) have passed in New
-- Haven. Drafts are never deleted: staff may have saved one on the wrong date.
--
-- pg_cron runs jobs in UTC, so the command works out New Haven time itself.
-- The job is named, so running this again replaces it instead of adding a
-- second one.
--
-- Apply with: supabase migration up --linked

create extension if not exists pg_cron with schema pg_catalog;

-- Every 15 minutes.
select cron.schedule(
  'delete-past-events',
  '*/15 * * * *',
  $$
  delete from public.events
  where status = 'published'
    and date + coalesce(end_time, '24:00') < (now() at time zone 'America/New_York')
  $$
);
