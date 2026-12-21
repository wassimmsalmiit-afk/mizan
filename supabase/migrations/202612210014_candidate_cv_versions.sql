alter table public.profiles add column if not exists cv_data jsonb not null default '{}'::jsonb;

create table if not exists public.candidate_cv_versions (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references auth.users(id) on delete cascade,
  job_id text not null,
  job_title text not null default '',
  company_name text not null default '',
  cv_data jsonb not null default '{}'::jsonb,
  cover_letter text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(candidate_id, job_id)
);

alter table public.candidate_cv_versions enable row level security;
revoke all on public.candidate_cv_versions from anon;
grant select, insert, update, delete on public.candidate_cv_versions to authenticated;

drop policy if exists "Candidates manage only their own CV versions" on public.candidate_cv_versions;
create policy "Candidates manage only their own CV versions"
on public.candidate_cv_versions for all to authenticated
using ((select auth.uid()) = candidate_id)
with check ((select auth.uid()) = candidate_id);

drop trigger if exists candidate_cv_versions_updated_at on public.candidate_cv_versions;
create trigger candidate_cv_versions_updated_at
before update on public.candidate_cv_versions
for each row execute procedure public.set_updated_at();

create index if not exists candidate_cv_versions_candidate_updated_idx
on public.candidate_cv_versions(candidate_id, updated_at desc);
