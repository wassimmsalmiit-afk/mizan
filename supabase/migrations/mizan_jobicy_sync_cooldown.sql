create table if not exists private.job_source_sync_state (
  source_name text primary key,
  last_started_at timestamptz not null
);
alter table private.job_source_sync_state enable row level security;
revoke all on private.job_source_sync_state from public, anon, authenticated;

create or replace function public.claim_jobicy_sync()
returns boolean language plpgsql security definer
set search_path = public, private, pg_temp as $$
declare previous_start timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended('mizan:jobicy-sync', 0));
  select last_started_at into previous_start
  from private.job_source_sync_state where source_name = 'jobicy' for update;
  if previous_start is not null and previous_start > now() - interval '1 hour' then
    return false;
  end if;
  insert into private.job_source_sync_state(source_name, last_started_at)
  values ('jobicy', now())
  on conflict (source_name) do update set last_started_at = excluded.last_started_at;
  return true;
end;
$$;
revoke all on function public.claim_jobicy_sync() from public, anon, authenticated;
grant execute on function public.claim_jobicy_sync() to service_role;

create or replace function public.release_jobicy_sync()
returns void language sql security definer
set search_path = public, private, pg_temp as $$
  update private.job_source_sync_state
  set last_started_at = now() - interval '1 hour' - interval '1 second'
  where source_name = 'jobicy';
$$;
revoke all on function public.release_jobicy_sync() from public, anon, authenticated;
grant execute on function public.release_jobicy_sync() to service_role;
