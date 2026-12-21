alter table public.jobs
  add column if not exists moderation_flags text[] not null default '{}';

comment on column public.jobs.moderation_flags is
  'Non-decisional automated review signals. Flags only prompt human examination and never approve or reject an offer.';
