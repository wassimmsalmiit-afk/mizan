-- Close EURES listings that disappear or expire in the next CC0 snapshot.
create or replace function public.close_stale_mizan_source_jobs(p_source_name text,p_scan_started_at timestamptz,p_limit integer default 5000)
returns integer
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $function$
declare v_closed integer := 0;
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_source_name <> 'EURES · Stapply CC0' then
    raise exception 'Unsupported source';
  end if;
  if p_limit < 1 or p_limit > 10000 then
    raise exception 'Invalid batch size';
  end if;
  with batch as (
    select id
    from public.jobs
    where source_name=p_source_name
      and status in ('active','pending')
      and (source_status_checked_at is null or source_status_checked_at < p_scan_started_at)
    order by created_at,id
    limit p_limit
    for update skip locked
  )
  update public.jobs j
  set status='closed',
      source_status='closed',
      source_status_checked_at=now(),
      updated_at=now()
  from batch b
  where j.id=b.id;
  get diagnostics v_closed = row_count;
  return v_closed;
end;
$function$;
revoke all on function public.close_stale_mizan_source_jobs(text,timestamptz,integer) from public,anon,authenticated;
grant execute on function public.close_stale_mizan_source_jobs(text,timestamptz,integer) to service_role;
