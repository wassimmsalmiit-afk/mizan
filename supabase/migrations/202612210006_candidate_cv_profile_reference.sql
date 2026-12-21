alter table public.profiles
  add column if not exists cv_path text,
  add column if not exists cv_filename text,
  add column if not exists cv_updated_at timestamptz;
comment on column public.profiles.cv_path is
  'Private candidate CV storage path in candidate-cvs bucket; access is enforced by Storage RLS.';
