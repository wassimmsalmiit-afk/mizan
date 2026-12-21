-- Let authenticated employers submit offers into the private moderation queue.
-- Public visibility still requires status='active' and a trusted MIZAN charter approval.
drop policy if exists "jobs_create_for_approved_employer" on public.jobs;
drop policy if exists "jobs_create_for_own_employer_review" on public.jobs;
create policy "jobs_create_for_own_employer_review" on public.jobs
for insert to authenticated
with check (
  status in ('draft','pending')
  and exists (
    select 1 from public.employer_profiles e
    where e.id = employer_id and e.owner_id = (select auth.uid())
  )
);
