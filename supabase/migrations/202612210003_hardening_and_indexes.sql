-- MIZAN hardening: stable search paths and supporting indexes.
alter function public.set_updated_at() set search_path = public, pg_temp;
alter function public.protect_moderated_status() set search_path = public, pg_temp;
alter function public.protect_job_status() set search_path = public, pg_temp;
alter function public.protect_application_identity() set search_path = public, pg_temp;

create index if not exists jobs_employer_id_idx on public.jobs (employer_id);
create index if not exists job_reports_job_id_idx on public.job_reports (job_id);
create index if not exists job_reports_reporter_id_idx on public.job_reports (reporter_id);
create index if not exists saved_jobs_job_id_idx on public.saved_jobs (job_id);

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using ((select auth.uid()) = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check ((select auth.uid()) = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "employers_read_approved_or_own" on public.employer_profiles;
create policy "employers_read_approved_or_own" on public.employer_profiles for select using (verification_status = 'approved' or owner_id = (select auth.uid()));
drop policy if exists "employers_create_own" on public.employer_profiles;
create policy "employers_create_own" on public.employer_profiles for insert with check (owner_id = (select auth.uid()));
drop policy if exists "employers_update_own" on public.employer_profiles;
create policy "employers_update_own" on public.employer_profiles for update using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

drop policy if exists "jobs_read_active_or_own" on public.jobs;
create policy "jobs_read_active_or_own" on public.jobs for select using (
  status = 'active' or exists (select 1 from public.employer_profiles e where e.id = employer_id and e.owner_id = (select auth.uid()))
);
drop policy if exists "jobs_create_for_approved_employer" on public.jobs;
create policy "jobs_create_for_approved_employer" on public.jobs for insert with check (
  status in ('draft','pending') and exists (
    select 1 from public.employer_profiles e where e.id = employer_id and e.owner_id = (select auth.uid()) and e.verification_status = 'approved'
  )
);
drop policy if exists "jobs_update_own_employer" on public.jobs;
create policy "jobs_update_own_employer" on public.jobs for update using (
  exists (select 1 from public.employer_profiles e where e.id = employer_id and e.owner_id = (select auth.uid()))
) with check (
  exists (select 1 from public.employer_profiles e where e.id = employer_id and e.owner_id = (select auth.uid()))
);

drop policy if exists "applications_read_candidate_or_employer" on public.applications;
create policy "applications_read_candidate_or_employer" on public.applications for select using (
  candidate_id = (select auth.uid()) or exists (
    select 1 from public.jobs j join public.employer_profiles e on e.id = j.employer_id
    where j.id = job_id and e.owner_id = (select auth.uid())
  )
);
drop policy if exists "applications_create_for_active_job" on public.applications;
create policy "applications_create_for_active_job" on public.applications for insert with check (
  candidate_id = (select auth.uid()) and exists (select 1 from public.jobs j where j.id = job_id and j.status = 'active')
);
drop policy if exists "applications_update_employer" on public.applications;
create policy "applications_update_employer" on public.applications for update using (
  exists (select 1 from public.jobs j join public.employer_profiles e on e.id = j.employer_id where j.id = job_id and e.owner_id = (select auth.uid()))
) with check (
  exists (select 1 from public.jobs j join public.employer_profiles e on e.id = j.employer_id where j.id = job_id and e.owner_id = (select auth.uid()))
);

drop policy if exists "saved_jobs_own_all" on public.saved_jobs;
create policy "saved_jobs_own_all" on public.saved_jobs for all using ((select auth.uid()) = candidate_id) with check ((select auth.uid()) = candidate_id);
drop policy if exists "job_reports_insert_own" on public.job_reports;
create policy "job_reports_insert_own" on public.job_reports for insert with check (reporter_id = (select auth.uid()));
drop policy if exists "job_reports_read_own" on public.job_reports;
create policy "job_reports_read_own" on public.job_reports for select using (reporter_id = (select auth.uid()));
