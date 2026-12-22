-- Mark an entire Stapply batch as seen in one indexed statement.
create or replace function public.mark_mizan_source_jobs_seen(p_source_name text,p_source_ids text[],p_checked_at timestamptz default now())
returns integer
language plpgsql
security definer
set search_path to 'public','private','pg_temp'
as $function$
declare v_updated integer:=0;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then
  raise exception 'Service role required';
 end if;
 if p_source_name not like 'Stapply · %' then
  raise exception 'Unsupported source';
 end if;
 if p_source_ids is null or cardinality(p_source_ids)>10000 then
  raise exception 'Invalid source id batch';
 end if;
 update public.jobs j
 set source_status='active',
     source_status_checked_at=coalesce(p_checked_at,now())
 where j.source_type='partner'
   and j.source_name=p_source_name
   and j.status in ('active','pending')
   and j.source_id=any(p_source_ids);
 get diagnostics v_updated=row_count;
 return v_updated;
end;
$function$;
revoke all on function public.mark_mizan_source_jobs_seen(text,text[],timestamptz) from public,anon,authenticated;
grant execute on function public.mark_mizan_source_jobs_seen(text,text[],timestamptz) to service_role;
