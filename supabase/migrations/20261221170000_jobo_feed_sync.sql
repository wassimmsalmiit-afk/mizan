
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
