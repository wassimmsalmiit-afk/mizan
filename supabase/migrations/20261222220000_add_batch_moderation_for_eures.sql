-- Efficiently review large EURES batches while keeping ambiguous jobs pending.
create or replace function public.review_mizan_imported_jobs_batch(p_source_name text,p_limit integer default 5000)
returns jsonb
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $function$
declare
  v_approved integer := 0;
  v_rejected integer := 0;
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_source_name <> 'EURES · Stapply CC0' then
    raise exception 'Unsupported moderation source';
  end if;
  if p_limit < 1 or p_limit > 10000 then
    raise exception 'Invalid batch size';
  end if;

  perform set_config('mizan.reviewing','on',true);

  with batch as (
    select id
    from public.jobs
    where source_type='partner'
      and source_name=p_source_name
      and status='pending'
      and coalesce(cardinality(moderation_flags),0)=0
    order by created_at,id
    limit p_limit
    for update skip locked
  )
  update public.jobs j
  set charter_status='approved',
      charter_reviewed_at=now(),
      charter_review_note='Prévalidation automatique MIZAN à partir des données publiques EURES / Stapply CC0. Ce contrôle n’est pas une certification religieuse ; vérifiez les missions auprès de l’employeur.',
      status='active',
      updated_at=now()
  from batch b
  where j.id=b.id;
  get diagnostics v_approved = row_count;

  with batch as (
    select j.id
    from public.jobs j
    where j.source_type='partner'
      and j.source_name=p_source_name
      and j.status='pending'
      and exists (
        select 1 from unnest(coalesce(j.moderation_flags,'{}'::text[])) f
        where f like 'BLOCAGE CHARTE%'
      )
    order by j.created_at,j.id
    limit p_limit
    for update skip locked
  )
  update public.jobs j
  set charter_status='rejected',
      charter_reviewed_at=now(),
      charter_review_note='Refus automatique MIZAN : activité explicitement exclue détectée dans les données publiques EURES.',
      status='rejected',
      updated_at=now()
  from batch b
  where j.id=b.id;
  get diagnostics v_rejected = row_count;

  return jsonb_build_object('approved',v_approved,'rejected',v_rejected);
end;
$function$;

revoke all on function public.review_mizan_imported_jobs_batch(text,integer) from public,anon,authenticated;
grant execute on function public.review_mizan_imported_jobs_batch(text,integer) to service_role;
