-- Any material edit to a published employer job returns it to moderation.
create or replace function public.protect_job_status()
returns trigger
language plpgsql
set search_path to 'public','pg_temp'
as $function$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     and coalesce(current_setting('mizan.reviewing', true), '') <> 'on'
     and new.status is distinct from old.status then
    if not (
      old.status='active'
      and new.status='pending'
      and new.charter_status='pending_review'
      and exists (
        select 1 from public.employer_profiles e
        where e.id=old.employer_id and e.owner_id=auth.uid()
      )
    ) then
      raise exception 'Job publication status is managed by MIZAN moderation';
    end if;
  end if;
  return new;
end;
$function$;

create or replace function public.protect_mizan_charter_review()
returns trigger
language plpgsql
set search_path to 'public','pg_temp'
as $function$
declare
  request_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  trusted_review boolean := coalesce(current_setting('mizan.reviewing', true), '') = 'on';
  owner_requeue boolean := false;
begin
  if request_role <> 'service_role' and not trusted_review then
    if tg_op = 'INSERT' then
      new.charter_status := 'pending_review';
      new.charter_reviewed_at := null;
      new.charter_review_note := null;
    elsif new.charter_status is distinct from old.charter_status
      or new.charter_reviewed_at is distinct from old.charter_reviewed_at
      or new.charter_review_note is distinct from old.charter_review_note then
      owner_requeue := old.status='active'
        and new.status='pending'
        and new.charter_status='pending_review'
        and new.charter_reviewed_at is null
        and new.charter_review_note is null
        and exists (
          select 1 from public.employer_profiles e
          where e.id=old.employer_id and e.owner_id=auth.uid()
        );
      if not owner_requeue then
        raise exception 'MIZAN: les décisions de la charte sont réservées à la modération';
      end if;
    end if;
  end if;
  return new;
end;
$function$;

create or replace function public.requeue_employer_job_edits()
returns trigger
language plpgsql
set search_path to 'public','pg_temp'
as $function$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     and auth.uid() is not null
     and old.status='active'
     and exists (
       select 1 from public.employer_profiles e
       where e.id=old.employer_id and e.owner_id=auth.uid()
     )
     and (
       new.company_name is distinct from old.company_name
       or new.title is distinct from old.title
       or new.description is distinct from old.description
       or new.city is distinct from old.city
       or new.contract_type is distinct from old.contract_type
       or new.contract_label is distinct from old.contract_label
       or new.salary_text is distinct from old.salary_text
       or new.activity_sector is distinct from old.activity_sector
       or new.company_activity is distinct from old.company_activity
       or new.products_services is distinct from old.products_services
       or new.mission_details is distinct from old.mission_details
       or new.source_url is distinct from old.source_url
       or new.remote_possible is distinct from old.remote_possible
       or new.entry_level is distinct from old.entry_level
       or new.dress_code_policy is distinct from old.dress_code_policy
     ) then
    new.status := 'pending';
    new.charter_status := 'pending_review';
    new.charter_reviewed_at := null;
    new.charter_review_note := null;
    new.moderation_flags := array_append(
      coalesce(new.moderation_flags,'{}'::text[]),
      'MODIFICATION EMPLOYEUR — nouvelle vérification MIZAN requise'
    );
  end if;
  return new;
end;
$function$;

drop trigger if exists a_requeue_mizan_employer_job_edits on public.jobs;
create trigger a_requeue_mizan_employer_job_edits
before update on public.jobs
for each row execute function public.requeue_employer_job_edits();
