-- Keep anonymous public reads independent from the private moderator schema.
drop policy if exists jobs_read_active_or_own on public.jobs;
drop policy if exists jobs_read_public_active on public.jobs;
drop policy if exists jobs_read_authenticated_scope on public.jobs;
create policy jobs_read_public_active on public.jobs
for select to anon using (status = 'active');
create policy jobs_read_authenticated_scope on public.jobs
for select to authenticated
using (
  status = 'active'
  or exists (
    select 1 from public.employer_profiles e
    where e.id = employer_id and e.owner_id = (select auth.uid())
  )
  or exists (
    select 1 from private.mizan_moderators m
    where m.user_id = (select auth.uid())
  )
);
