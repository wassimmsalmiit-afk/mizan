
create table if not exists public.mizan_source_sync_state (
  source_name text primary key,
  cursor text,
  backfill_complete boolean not null default false,
  last_run_started_at timestamptz,
  expired_cursor text,
  last_expired_sync_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.mizan_source_sync_state enable row level security;
revoke all on table public.mizan_source_sync_state from public, anon, authenticated;
grant all on table public.mizan_source_sync_state to service_role;

create or replace function public.close_mizan_imported_jobs(p_source_ids text[])
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  closed_count integer := 0;
begin
  if p_source_ids is null or cardinality(p_source_ids)=0 then
    return 0;
  end if;
  perform set_config('mizan.reviewing', 'on', true);
  update public.jobs
  set status='closed'
  where source_type='partner'
    and source_name='Jobo'
    and status='active'
    and source_id=any(p_source_ids);
  get diagnostics closed_count = row_count;
  return closed_count;
end;
$$;
revoke all on function public.close_mizan_imported_jobs(text[]) from public, anon, authenticated;
grant execute on function public.close_mizan_imported_jobs(text[]) to service_role;


create or replace function public.review_mizan_jobo_batch(p_source_ids text[])
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  approved_count integer := 0;
  rejected_count integer := 0;
  pending_count integer := 0;
begin
  if p_source_ids is null or cardinality(p_source_ids)=0 then
    return jsonb_build_object('approved',0,'rejected',0,'pending',0);
  end if;
  perform set_config('mizan.reviewing','on',true);

  with candidates as (
    select
      id,
      exists (
        select 1 from unnest(coalesce(moderation_flags, array[]::text[])) f
        where f like 'BLOCAGE CHARTE%'
      ) as blocked,
      exists (
        select 1 from unnest(coalesce(moderation_flags, array[]::text[])) f
        where lower(f) like '%page de présentation employeur%'
      ) as quality_review
    from public.jobs
    where source_type='partner'
      and source_name='Jobo'
      and status='pending'
      and source_id=any(p_source_ids)
  )
  update public.jobs j
  set status=case when c.blocked then 'rejected' else 'active' end,
      charter_status=case when c.blocked then 'rejected' else 'approved' end,
      charter_reviewed_at=now(),
      charter_review_note=case
        when c.blocked then 'Refus automatique : signal explicite d’activité exclue détecté dans les données Jobo.'
        else 'Prévalidation automatique MIZAN : aucun signal d’activité exclue détecté dans les données disponibles. Ce contrôle automatisé n’est pas une certification religieuse ; vérifiez les missions et conditions chez l’employeur.'
      end
  from candidates c
  where j.id=c.id
    and (c.blocked or not c.quality_review);

  select
    count(*) filter (where status='active' and charter_status='approved'),
    count(*) filter (where status='rejected' and charter_status='rejected'),
    count(*) filter (where status='pending' and charter_status='pending_review')
  into approved_count,rejected_count,pending_count
  from public.jobs
  where source_type='partner' and source_name='Jobo' and source_id=any(p_source_ids);

  return jsonb_build_object('approved',approved_count,'rejected',rejected_count,'pending',pending_count);
end;
$$;
revoke all on function public.review_mizan_jobo_batch(text[]) from public, anon, authenticated;
grant execute on function public.review_mizan_jobo_batch(text[]) to service_role;
