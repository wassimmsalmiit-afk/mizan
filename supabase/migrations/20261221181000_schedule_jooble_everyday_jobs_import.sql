do $$
begin
  if exists (select 1 from cron.job where jobname = 'mizan-jooble-import') then
    perform cron.unschedule('mizan-jooble-import');
  end if;
end $$;

select cron.schedule(
  'mizan-jooble-import',
  '0 */12 * * *',
  $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='mizan_project_url') || '/functions/v1/scheduled-everyday-jobs-import',
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'apikey',(select decrypted_secret from vault.decrypted_secrets where name='mizan_publishable_key')
    ),
    body := jsonb_build_object(
      'token',(select decrypted_secret from vault.decrypted_secrets where name='mizan_import_token')
    ),
    timeout_milliseconds := 120000
  );
  $job$
);
