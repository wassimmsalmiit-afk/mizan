-- Increase YubHub search rotation frequency. Jobs Every Hour enforces its own hourly feed gate in the Edge Function.
-- Do not replace the moderation RPC here: its production implementation contains additional safeguards.
select cron.unschedule(jobid) from cron.job where jobname='mizan-yubhub-import';
select cron.schedule('mizan-yubhub-import','*/3 * * * *',$cmd$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='mizan_project_url') || '/functions/v1/scheduled-yubhub-import',
  headers := jsonb_build_object('Content-Type','application/json','apikey',(select decrypted_secret from vault.decrypted_secrets where name='mizan_publishable_key')),
  body := jsonb_build_object('token',(select decrypted_secret from vault.decrypted_secrets where name='mizan_import_token')),
  timeout_milliseconds := 60000
 );
$cmd$);
