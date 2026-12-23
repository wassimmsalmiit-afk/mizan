-- Central moderation allowlist for all verified MIZAN import sources.
create or replace function public.review_mizan_imported_jobs_batch(p_source_name text,p_limit integer default 5000)
returns jsonb
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $function$
declare v_approved integer:=0; v_rejected integer:=0;
begin
 if p_source_name not like 'Stapply · %'
   and p_source_name not like 'data.gouv.fr · %'
   and p_source_name not like 'JOA · %'
   and p_source_name not like 'Headcount Labs · %'
   and p_source_name not like 'La Bonne Alternance · %'
   and p_source_name not in ('Grand Paris Seine Ouest · Open Data','Emploi-Territorial','Choisir le service public','Greenhouse','Lever','Ashby','Workable','Recruitee','Teamtailor','Personio','Pinpoint','YubHub','SmartRecruiters','Jobicy','RemoteOK','Jobo','CareerSite') then
  raise exception 'Unsupported moderation source';
 end if;
 if p_limit<1 or p_limit>10000 then raise exception 'Invalid batch size'; end if;
 perform set_config('mizan.reviewing','on',true);
 with batch as (
  select id,
   case when exists(select 1 from unnest(coalesce(moderation_flags,'{}'::text[])) f where f like 'BLOCAGE CHARTE%')
    then 'rejected' else 'approved' end as decision
  from public.jobs
  where source_type='partner' and source_name=p_source_name and status='pending'
   and (coalesce(cardinality(moderation_flags),0)=0 or exists(
    select 1 from unnest(coalesce(moderation_flags,'{}'::text[])) f where f like 'BLOCAGE CHARTE%'
   ))
  order by created_at,id limit p_limit for update skip locked
 ), updated as (
  update public.jobs j
  set charter_status=case when b.decision='approved' then 'approved' else 'rejected' end,
      charter_reviewed_at=now(),
      charter_review_note=case
       when b.decision='approved' then 'Prévalidation automatique MIZAN à partir des métadonnées publiques de l’employeur. Ce contrôle n’est pas une certification religieuse ; vérifiez les missions et les activités de l’employeur.'
       else 'Refus automatique MIZAN : activité explicitement exclue détectée dans les métadonnées publiques.'
      end,
      status=case when b.decision='approved' then 'active' else 'rejected' end,
      updated_at=now()
  from batch b where j.id=b.id returning j.status
 )
 select count(*) filter(where status='active'),count(*) filter(where status='rejected')
 into v_approved,v_rejected from updated;
 return jsonb_build_object('approved',v_approved,'rejected',v_rejected);
end;
$function$;
revoke all on function public.review_mizan_imported_jobs_batch(text,integer) from public,anon,authenticated;
grant execute on function public.review_mizan_imported_jobs_batch(text,integer) to service_role;

-- Headcount free quota importer (98k safety ceiling).
select cron.unschedule(jobid) from cron.job where jobname='mizan-headcount-import';
select cron.schedule('mizan-headcount-import','*/5 * * * *',$cmd$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='mizan_project_url') || '/functions/v1/scheduled-headcount-import',
  headers := jsonb_build_object('Content-Type','application/json','apikey',(select decrypted_secret from vault.decrypted_secrets where name='mizan_publishable_key')),
  body := jsonb_build_object('token',(select decrypted_secret from vault.decrypted_secrets where name='mizan_import_token')),
  timeout_milliseconds := 120000
 );
$cmd$);

-- Public ATS: process small directory batches frequently to avoid CPU limits.
select cron.unschedule(jobid) from cron.job where jobname='mizan-public-ats-import';
select cron.schedule('mizan-public-ats-import','*/15 * * * *',$cmd$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='mizan_project_url') || '/functions/v1/scheduled-public-ats-import',
  headers := jsonb_build_object('Content-Type','application/json','apikey',(select decrypted_secret from vault.decrypted_secrets where name='mizan_publishable_key')),
  body := jsonb_build_object('token',(select decrypted_secret from vault.decrypted_secrets where name='mizan_import_token')),
  timeout_milliseconds := 120000
 );
$cmd$);

-- Open data feeds: refresh twice daily.
select cron.unschedule(jobid) from cron.job where jobname='mizan-datagouv-jobs-import';
select cron.schedule('mizan-datagouv-jobs-import','15 */12 * * *',$cmd$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='mizan_project_url') || '/functions/v1/scheduled-datagouv-jobs-import',
  headers := jsonb_build_object('Content-Type','application/json','apikey',(select decrypted_secret from vault.decrypted_secrets where name='mizan_publishable_key')),
  body := jsonb_build_object('token',(select decrypted_secret from vault.decrypted_secrets where name='mizan_import_token')),
  timeout_milliseconds := 120000
 );
$cmd$);

-- Employer career feeds: refresh every six hours.
select cron.unschedule(jobid) from cron.job where jobname='mizan-career-sites-import';
select cron.schedule('mizan-career-sites-import','25 */6 * * *',$cmd$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='mizan_project_url') || '/functions/v1/scheduled-career-sites-import',
  headers := jsonb_build_object('Content-Type','application/json','apikey',(select decrypted_secret from vault.decrypted_secrets where name='mizan_publishable_key')),
  body := jsonb_build_object('token',(select decrypted_secret from vault.decrypted_secrets where name='mizan_import_token')),
  timeout_milliseconds := 120000
 );
$cmd$);
select cron.unschedule(jobid) from cron.job where jobname='mizan-careers-jsonld-import';
select cron.schedule('mizan-careers-jsonld-import','45 */6 * * *',$cmd$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='mizan_project_url') || '/functions/v1/scheduled-careers-jsonld-import',
  headers := jsonb_build_object('Content-Type','application/json','apikey',(select decrypted_secret from vault.decrypted_secrets where name='mizan_publishable_key')),
  body := jsonb_build_object('token',(select decrypted_secret from vault.decrypted_secrets where name='mizan_import_token')),
  timeout_milliseconds := 120000
 );
$cmd$);

-- LBA export is refreshed daily at 03:00 Paris time. Run after the export window.
select cron.unschedule(jobid) from cron.job where jobname='mizan-lba-import';
select cron.schedule('mizan-lba-import','15 4 * * *',$cmd$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='mizan_project_url') || '/functions/v1/scheduled-lba-import',
  headers := jsonb_build_object('Content-Type','application/json','apikey',(select decrypted_secret from vault.decrypted_secrets where name='mizan_publishable_key')),
  body := jsonb_build_object('token',(select decrypted_secret from vault.decrypted_secrets where name='mizan_import_token')),
  timeout_milliseconds := 120000
 );
$cmd$);

-- JOA: France employer-direct + French public-agency sources (CSP and Emploi-Territorial).
-- One small daily batch stays within the free Explore monthly allowance.
select cron.unschedule(jobid) from cron.job where jobname='mizan-joa-import';
select cron.schedule('mizan-joa-import','15 5 * * *',$cmd$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='mizan_project_url') || '/functions/v1/scheduled-joa-import',
  headers := jsonb_build_object('Content-Type','application/json','apikey',(select decrypted_secret from vault.decrypted_secrets where name='mizan_publishable_key')),
  body := jsonb_build_object('token',(select decrypted_secret from vault.decrypted_secrets where name='mizan_import_token')),
  timeout_milliseconds := 120000
 );
$cmd$);
