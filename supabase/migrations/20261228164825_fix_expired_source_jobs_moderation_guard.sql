create or replace function private.close_expired_source_jobs()
returns integer
language plpgsql
security definer
set search_path to 'public','private','pg_temp'
as $function$
declare
  v_closed integer := 0;
begin
  perform set_config('mizan.reviewing', 'on', true);

  update public.jobs
  set status = 'closed',
      source_status = 'closed',
      updated_at = now()
  where source_expires_at is not null
    and source_expires_at <= now()
    and status in ('active','pending');

  get diagnostics v_closed = row_count;
  return v_closed;
end;
$function$;

revoke all on function private.close_expired_source_jobs() from public, anon, authenticated;
grant execute on function private.close_expired_source_jobs() to postgres;

select cron.alter_job(
  job_id := (select jobid from cron.job where jobname = 'mizan-expire-source-jobs'),
  command := 'select private.close_expired_source_jobs();'
);