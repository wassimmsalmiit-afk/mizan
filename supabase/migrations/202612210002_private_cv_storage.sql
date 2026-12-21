-- Additional protections for candidate documents and application identity.
-- Apply after 202612210001_initial_schema.sql.

create or replace function public.protect_application_identity()
returns trigger language plpgsql as $$
begin
  if auth.role() <> 'service_role'
     and (new.job_id is distinct from old.job_id
       or new.candidate_id is distinct from old.candidate_id) then
    raise exception 'Application ownership and target job cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_application_identity_mizan on public.applications;
create trigger protect_application_identity_mizan
before update on public.applications
for each row execute procedure public.protect_application_identity();

-- Private CV storage. Candidates upload into a folder named with their auth user ID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'candidate-cvs',
  'candidate-cvs',
  false,
  10485760,
  array['application/pdf']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf'];

drop policy if exists "candidate_cv_upload_own_folder" on storage.objects;
create policy "candidate_cv_upload_own_folder" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'candidate-cvs'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "candidate_cv_read_own_or_employer" on storage.objects;
create policy "candidate_cv_read_own_or_employer" on storage.objects
for select to authenticated
using (
  bucket_id = 'candidate-cvs'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (
      select 1
      from public.applications a
      join public.jobs j on j.id = a.job_id
      join public.employer_profiles e on e.id = j.employer_id
      where a.candidate_id::text = (storage.foldername(name))[1]
        and a.cv_path = name
        and e.owner_id = auth.uid()
    )
  )
);

drop policy if exists "candidate_cv_delete_own" on storage.objects;
create policy "candidate_cv_delete_own" on storage.objects
for delete to authenticated
using (
  bucket_id = 'candidate-cvs'
  and (storage.foldername(name))[1] = auth.uid()::text
);
