-- Defense in depth: only charter-approved active jobs are visible or can receive applications.
drop policy if exists jobs_read_public_active on public.jobs;
create policy jobs_read_public_active on public.jobs
for select to anon
using (status='active' and charter_status='approved');

drop policy if exists jobs_read_authenticated_scope on public.jobs;
create policy jobs_read_authenticated_scope on public.jobs
for select to authenticated
using (
  (status='active' and charter_status='approved')
  or exists(select 1 from public.employer_profiles e where e.id=jobs.employer_id and e.owner_id=auth.uid())
  or exists(select 1 from private.mizan_moderators m where m.user_id=auth.uid())
);

drop policy if exists applications_create_for_active_job on public.applications;
create policy applications_create_for_active_job on public.applications
for insert to public
with check (
  candidate_id=auth.uid()
  and exists(select 1 from public.jobs j where j.id=applications.job_id and j.status='active' and j.charter_status='approved')
);
