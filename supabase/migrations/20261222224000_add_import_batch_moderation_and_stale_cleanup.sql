create index if not exists jobs_pending_partner_source_created_idx
on public.jobs(source_name,created_at,id)
where source_type='partner' and status='pending';

create or replace function public.review_mizan_imported_jobs_batch(p_source_name text,p_limit integer default 5000)
returns jsonb
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $function$
declare v_approved integer:=0; v_rejected integer:=0;
begin
  if p_source_name not like 'Stapply · %' and p_source_name not like 'data.gouv.fr · %'
    and p_source_name not in ('Greenhouse','Lever','Ashby','Workable','Recruitee','Teamtailor','Personio','Pinpoint','YubHub','SmartRecruiters','Jobicy','RemoteOK','Jobo') then
    raise exception 'Unsupported moderation source';
  end if;
  if p_limit<1 or p_limit>10000 then raise exception 'Invalid batch size'; end if;
  perform set_config('mizan.reviewing','on',true);
  with batch as (
    select id,
      case when exists(select 1 from unnest(coalesce(moderation_flags,'{}'::text[])) f where f like 'BLOCAGE CHARTE%')
        then 'rejected' else 'approved' end as decision
    from public.jobs
    where source_type='partner' and source_name=p_source_name and status='pending'
      and (coalesce(cardinality(moderation_flags),0)=0 or exists(
        select 1 from unnest(coalesce(moderation_flags,'{}'::text[])) f where f like 'BLOCAGE CHARTE%'
      ))
    order by created_at,id limit p_limit for update skip locked
  ),
  updated as (
    update public.jobs j
    set charter_status=case when b.decision='approved' then 'approved' else 'rejected' end,
        charter_reviewed_at=now(),
        charter_review_note=case
          when b.decision='approved' then 'Prévalidation automatique MIZAN à partir de données publiques de l’employeur ou d’un flux sous licence. Ce contrôle n’est pas une certification religieuse ; vérifiez les missions et les activités de l’employeur.'
          else 'Refus automatique MIZAN : activité explicitement exclue détectée dans les données publiques.'
        end,
        status=case when b.decision='approved' then 'active' else 'rejected' end,
        updated_at=now()
    from batch b where j.id=b.id returning j.status
  )
  select count(*) filter(where status='active'),count(*) filter(where status='rejected')
  into v_approved,v_rejected from updated;
  return jsonb_build_object('approved',v_approved,'rejected',v_rejected);
end;
$function$;
revoke all on function public.review_mizan_imported_jobs_batch(text,integer) from public,anon,authenticated;
grant execute on function public.review_mizan_imported_jobs_batch(text,integer) to service_role;

create or replace function public.close_stale_stapply_source_jobs(p_source_name text,p_scan_started_at timestamptz,p_limit integer default 5000)
returns integer
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $function$
declare v_closed integer:=0;
begin
  if p_source_name not like 'Stapply · %' and p_source_name not like 'data.gouv.fr · %' then
    raise exception 'Unsupported source';
  end if;
  if p_limit<1 or p_limit>10000 then raise exception 'Invalid batch size'; end if;
  with batch as (
    select id from public.jobs
    where source_name=p_source_name and status in ('active','pending')
      and (source_status_checked_at is null or source_status_checked_at<p_scan_started_at)
    order by id limit p_limit for update skip locked
  )
  update public.jobs j
  set status='closed',source_status='closed',source_status_checked_at=now(),updated_at=now()
  from batch b where j.id=b.id;
  get diagnostics v_closed=row_count;
  return v_closed;
end;
$function$;
revoke all on function public.close_stale_stapply_source_jobs(text,timestamptz,integer) from public,anon,authenticated;
grant execute on function public.close_stale_stapply_source_jobs(text,timestamptz,integer) to service_role;