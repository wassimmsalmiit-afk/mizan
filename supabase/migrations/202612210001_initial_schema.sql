-- MIZAN initial schema
-- No religion, belief, ethnicity or other sensitive identity field is collected.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  city text not null default '',
  headline text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.employer_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  company_name text not null,
  sector text not null default 'Autre / à préciser',
  description text not null default '',
  website text,
  verification_status text not null default 'pending'
    check (verification_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.employer_profiles(id) on delete cascade,
  title text not null,
  description text not null,
  city text not null,
  contract_type text not null check (contract_type in ('CDI','CDD','Alternance','Intérim','Stage','Freelance')),
  salary_text text not null default 'À définir',
  activity_sector text not null default 'Autre / à préciser',
  remote_possible boolean not null default false,
  entry_level boolean not null default false,
  dress_code_policy text not null default '',
  dress_code_status text not null default 'not_provided'
    check (dress_code_status in ('published','to_confirm','not_provided')),
  status text not null default 'pending'
    check (status in ('draft','pending','active','rejected','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  candidate_id uuid not null references auth.users(id) on delete cascade,
  cv_path text,
  cover_letter text not null default '',
  status text not null default 'submitted'
    check (status in ('submitted','reviewing','interview','rejected','accepted','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, candidate_id)
);

create table if not exists public.saved_jobs (
  candidate_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (candidate_id, job_id)
);

create table if not exists public.job_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  reason text not null check (reason in ('misleading','discriminatory','fraud','other')),
  details text not null default '',
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now()
);

create index if not exists jobs_public_search_idx on public.jobs (status, city, activity_sector, contract_type);
create index if not exists applications_candidate_idx on public.applications (candidate_id, created_at desc);
create index if not exists applications_job_idx on public.applications (job_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_mizan on auth.users;
create trigger on_auth_user_created_mizan
after insert on auth.users
for each row execute procedure public.create_profile_for_new_user();

create or replace function public.protect_moderated_status()
returns trigger language plpgsql as $$
begin
  if auth.role() <> 'service_role' and new.verification_status is distinct from old.verification_status then
    raise exception 'Employer verification status is managed by MIZAN moderation';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_employer_status_mizan on public.employer_profiles;
create trigger protect_employer_status_mizan
before update on public.employer_profiles
for each row execute procedure public.protect_moderated_status();

create or replace function public.protect_job_status()
returns trigger language plpgsql as $$
begin
  if auth.role() <> 'service_role' and new.status is distinct from old.status then
    raise exception 'Job publication status is managed by MIZAN moderation';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_job_status_mizan on public.jobs;
create trigger protect_job_status_mizan
before update on public.jobs
for each row execute procedure public.protect_job_status();

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
for each row execute procedure public.set_updated_at();
drop trigger if exists employers_updated_at on public.employer_profiles;
create trigger employers_updated_at before update on public.employer_profiles
for each row execute procedure public.set_updated_at();
drop trigger if exists jobs_updated_at on public.jobs;
create trigger jobs_updated_at before update on public.jobs
for each row execute procedure public.set_updated_at();
drop trigger if exists applications_updated_at on public.applications;
create trigger applications_updated_at before update on public.applications
for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.employer_profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.saved_jobs enable row level security;
alter table public.job_reports enable row level security;

-- Candidate profile: each user can read and edit only their own profile.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Approved employer profiles are public; pending/rejected records remain visible only to their owner.
drop policy if exists "employers_read_approved_or_own" on public.employer_profiles;
create policy "employers_read_approved_or_own" on public.employer_profiles for select
using (verification_status = 'approved' or owner_id = auth.uid());
drop policy if exists "employers_create_own" on public.employer_profiles;
create policy "employers_create_own" on public.employer_profiles for insert with check (owner_id = auth.uid());
drop policy if exists "employers_update_own" on public.employer_profiles;
create policy "employers_update_own" on public.employer_profiles for update
using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Public visitors can see active offers. Employers can also see their own pending/draft offers.
drop policy if exists "jobs_read_active_or_own" on public.jobs;
create policy "jobs_read_active_or_own" on public.jobs for select
using (
  status = 'active'
  or exists (
    select 1 from public.employer_profiles e
    where e.id = employer_id and e.owner_id = auth.uid()
  )
);
drop policy if exists "jobs_create_for_approved_employer" on public.jobs;
create policy "jobs_create_for_approved_employer" on public.jobs for insert
with check (
  status in ('draft','pending')
  and exists (
    select 1 from public.employer_profiles e
    where e.id = employer_id
      and e.owner_id = auth.uid()
      and e.verification_status = 'approved'
  )
);
drop policy if exists "jobs_update_own_employer" on public.jobs;
create policy "jobs_update_own_employer" on public.jobs for update
using (
  exists (select 1 from public.employer_profiles e where e.id = employer_id and e.owner_id = auth.uid())
)
with check (
  exists (select 1 from public.employer_profiles e where e.id = employer_id and e.owner_id = auth.uid())
);

-- Applications: candidates see their own; employers see applications to their own offers.
drop policy if exists "applications_read_candidate_or_employer" on public.applications;
create policy "applications_read_candidate_or_employer" on public.applications for select
using (
  candidate_id = auth.uid()
  or exists (
    select 1 from public.jobs j
    join public.employer_profiles e on e.id = j.employer_id
    where j.id = job_id and e.owner_id = auth.uid()
  )
);
drop policy if exists "applications_create_for_active_job" on public.applications;
create policy "applications_create_for_active_job" on public.applications for insert
with check (
  candidate_id = auth.uid()
  and exists (select 1 from public.jobs j where j.id = job_id and j.status = 'active')
);
drop policy if exists "applications_update_employer" on public.applications;
create policy "applications_update_employer" on public.applications for update
using (
  exists (
    select 1 from public.jobs j
    join public.employer_profiles e on e.id = j.employer_id
    where j.id = job_id and e.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.jobs j
    join public.employer_profiles e on e.id = j.employer_id
    where j.id = job_id and e.owner_id = auth.uid()
  )
);

-- Saved jobs are private to the candidate.
drop policy if exists "saved_jobs_own_all" on public.saved_jobs;
create policy "saved_jobs_own_all" on public.saved_jobs for all
using (candidate_id = auth.uid()) with check (candidate_id = auth.uid());

-- A user may file and read their own reports; moderation is handled by a trusted server/admin.
drop policy if exists "job_reports_insert_own" on public.job_reports;
create policy "job_reports_insert_own" on public.job_reports for insert with check (reporter_id = auth.uid());
drop policy if exists "job_reports_read_own" on public.job_reports;
create policy "job_reports_read_own" on public.job_reports for select using (reporter_id = auth.uid());

comment on table public.profiles is 'Candidate profile. Intentionally contains no religion or belief fields.';
comment on table public.jobs is 'Job facts and employer-published work conditions; no religious certification field.';
comment on column public.jobs.dress_code_policy is 'Employer-provided factual dress/equipment policy. Must be checked by the candidate.';
