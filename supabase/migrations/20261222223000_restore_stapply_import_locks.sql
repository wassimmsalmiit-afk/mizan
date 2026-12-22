-- Keep the three independent Stapply workers and the data.gouv importer on separate locks.
create or replace function public.claim_mizan_import_lock(p_lock_name text,p_lease_seconds integer default 65)
returns boolean
language plpgsql
security definer
set search_path to 'public','private','pg_temp'
as $function$
declare v_claimed boolean:=false;
begin
  if p_lock_name not in ('stapply-secondary','stapply-priority','stapply-eures','datagouv-jobs')
     or p_lease_seconds<30 or p_lease_seconds>180 then
    raise exception 'Invalid import lock';
  end if;
  insert into private.mizan_import_locks(lock_name,lease_until,updated_at)
  values(p_lock_name,now()+make_interval(secs=>p_lease_seconds),now())
  on conflict(lock_name) do update
    set lease_until=excluded.lease_until,updated_at=now()
    where private.mizan_import_locks.lease_until<now()
  returning true into v_claimed;
  return coalesce(v_claimed,false);
end;
$function$;

revoke all on function public.claim_mizan_import_lock(text,integer) from public,anon,authenticated;
grant execute on function public.claim_mizan_import_lock(text,integer) to service_role;
