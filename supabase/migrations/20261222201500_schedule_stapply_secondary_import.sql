-- Rotate through the additional Stapply CC0 ATS snapshots every three minutes.
do $$
declare existing_job bigint;
begin
  select jobid into existing_job from cron.job where jobname='mizan-stapply-secondary-import';
  if existing_job is not null then perform cron.unschedule(existing_job); end if;
  perform cron.schedule(
    'mizan-stapply-secondary-import',
    '*/3 * * * *',
    $job$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name='mizan_project_url') || '/functions/v1/scheduled-stapply-secondary-import',
        headers := jsonb_build_object('Content-Type','application/json','apikey',(select decrypted_secret from vault.decrypted_secrets where name='mizan_publishable_key')),
        body := jsonb_build_object('token',(select decrypted_secret from vault.decrypted_secrets where name='mizan_import_token')),
        timeout_milliseconds := 120000
      );
    $job$
  );
end $$;
