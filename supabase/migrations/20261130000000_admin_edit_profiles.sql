-- Lets OPA staff add or change any postdoc's appointment details (name,
-- NetID, department, start date, visa) from the postdoc's page in the admin
-- Completion overview, e.g. to fix a wrong start date or fill them in for
-- someone who hasn't yet.
--
-- Until now admins could read every profile but not change one (see
-- 20261118120000_postdoc_progress.sql). Checklist progress, workbook status
-- and answers stay the postdoc's own: admins still can't change those.
--
-- Apply with: supabase migration up --remote

create policy "Admins add anyone's profile"
on public.profiles for insert
to authenticated
with check ((select public.is_admin()));

create policy "Admins change anyone's profile"
on public.profiles for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

-- "Last active" on the overview should mean the postdoc was active, so an
-- admin's edit doesn't count. Runs as its owner to read when the postdoc last
-- signed in, which signed-in users can't see in auth.users.
create or replace function public.profiles_touch_last_active()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id = (select auth.uid()) then
    -- They saved it themselves, or checked off a task or saved workbook
    -- answers (those triggers update their profile).
    new.last_active_at := now();
  elsif tg_op = 'UPDATE' then
    -- Someone else changed it: keep when they were last active.
    new.last_active_at := old.last_active_at;
  else
    -- Someone else added it: use when they last signed in, which is what the
    -- overview showed for them before they had a profile.
    new.last_active_at := coalesce(
      (select u.last_sign_in_at from auth.users as u where u.id = new.user_id),
      now()
    );
  end if;
  return new;
end;
$$;
