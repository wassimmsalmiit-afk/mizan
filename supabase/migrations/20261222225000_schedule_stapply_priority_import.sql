-- Separate priority ATS feeds from the broad Stapply source rotation.
select cron.schedule(
  'mizan-stapply-priority-import',
  '* * * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name='mizan_project_url') || '/functions/v1/scheduled-stapply-priority-import',
      headers := jsonb_build_object('Content-Type','application/json','apikey',(select decrypted_secret from vault.decrypted_secrets where name='mizan_publishable_key')),
      body := jsonb_build_object('token',(select decrypted_secret from vault.decrypted_secrets where name='mizan_import_token')),
      timeout_milliseconds := 120000
    );
  $job$
);
