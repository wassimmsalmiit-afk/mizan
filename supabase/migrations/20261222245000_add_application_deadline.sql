-- Store application deadlines supplied by public job feeds.
alter table public.jobs add column if not exists application_deadline timestamptz;
create index if not exists jobs_application_deadline_idx on public.jobs(application_deadline) where application_deadline is not null;
