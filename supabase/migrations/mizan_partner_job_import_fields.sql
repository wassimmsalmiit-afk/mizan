-- Allow imported partner listings without inventing employer accounts.
alter table public.jobs
  alter column employer_id drop not null,
  add column if not exists company_name text not null default '',
  add column if not exists contract_label text not null default '';

update public.jobs j
set company_name = coalesce(e.company_name, '')
from public.employer_profiles e
where j.employer_id = e.id and j.company_name = '';

alter table public.jobs drop constraint if exists jobs_employer_id_fkey;
alter table public.jobs
  add constraint jobs_employer_id_fkey
  foreign key (employer_id) references public.employer_profiles(id) on delete set null;

alter table public.jobs drop constraint if exists jobs_contract_type_check;
alter table public.jobs
  add constraint jobs_contract_type_check
  check (contract_type in ('CDI','CDD','Alternance','Intérim','Stage','Freelance','Temps partiel','Autre'));

drop index if exists public.jobs_source_dedup_idx;
create unique index jobs_source_dedup_idx
  on public.jobs (source_type, source_id);

comment on column public.jobs.company_name is
  'Denormalized display name for partner-imported listings; employer-owned listings may continue using employer_profiles.';
comment on column public.jobs.contract_label is
  'Original source employment type label, preserved when it does not map exactly to the internal contract taxonomy.';
