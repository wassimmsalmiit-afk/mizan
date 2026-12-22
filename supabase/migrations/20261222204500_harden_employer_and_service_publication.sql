-- Protect employer verification, require employer approval for job publication,
-- and enforce Premium status for all service-listing publication transitions.
create or replace function public.protect_moderated_status()
returns trigger
language plpgsql
set search_path to 'public','pg_temp'
as $function$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    if tg_op = 'INSERT' then
      new.verification_status := 'pending';
    elsif new.verification_status is distinct from old.verification_status then
      raise exception 'Employer verification status is managed by MIZAN moderation';
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists protect_employer_status_mizan on public.employer_profiles;
create trigger protect_employer_status_mizan
before insert or update on public.employer_profiles
for each row execute function public.protect_moderated_status();

create or replace function public.enforce_mizan_charter_activation()
returns trigger
language plpgsql
set search_path to 'public','pg_temp'
as $function$
begin
  if new.status = 'active' and (
    new.charter_status <> 'approved'
    or new.charter_reviewed_at is null
  ) then
    raise exception 'MIZAN: une offre doit être validée selon la charte avant publication';
  end if;
  if new.status = 'active' and new.employer_id is not null and not exists (
    select 1 from public.employer_profiles e
    where e.id = new.employer_id and e.verification_status = 'approved'
  ) then
    raise exception 'MIZAN: un employeur doit être vérifié avant de publier une offre';
  end if;
  return new;
end;
$function$;

create or replace function public.enforce_mizan_service_listing_charter()
returns trigger
language plpgsql
set search_path to 'public','pg_temp'
as $function$
declare
  v_text text;
  v_normalized text;
  v_term text;
  v_blocked text[] := array[
    'banque','banques','bank','banks','banking','riba',
    'pret a interet','prets a interet','credit a interet','credits a interet',
    'interest based','interest-based','interest bearing','interest-bearing',
    'conventional banking','conventional finance','finance conventionnelle',
    'loan','loans','lending','lender','mortgage','mortgages',
    'alcool','alcohol','biere','beer','vin','wine','spiritueux','tabac','tobacco',
    'casino','gambling','betting','paris sportif','jeux d argent',
    'armement','armes','weapon','weapons','pornographie','porn','adult content','adult entertainment',
    'porc','pork','supermarche','supermarches','supermarket','supermarkets',
    'hypermarche','hypermarches','hypermarket','hypermarkets',
    'grocery store','grocery stores','superstore','superstores'
  ];
begin
  v_text := concat_ws(' ', new.title, new.category, new.description);
  v_normalized := translate(lower(v_text),
    'àáâäãåçéèêëìíîïñòóôöõùúûüýÿœæ',
    'aaaaaaceeeeiiiinooooouuuuyyoa');

  foreach v_term in array v_blocked loop
    if v_normalized ~ ('(^|[^a-z0-9])' || v_term || '($|[^a-z0-9])') then
      raise exception 'Cette annonce ne respecte pas la charte MIZAN.'
        using errcode = '23514';
    end if;
  end loop;

  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    if not exists (
      select 1 from public.subscriptions s
      where s.user_id = new.owner_id
        and s.status in ('active','trialing')
        and (s.current_period_end is null or s.current_period_end > now())
    ) then
      raise exception 'Un abonnement MIZAN Premium actif est nécessaire pour publier une annonce de service.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$function$;

alter policy applications_create_for_active_job on public.applications
with check (
  candidate_id=auth.uid()
  and (cv_path is null or split_part(cv_path,'/',1)=auth.uid()::text)
  and exists(select 1 from public.jobs j where j.id=applications.job_id and j.status='active' and j.charter_status='approved')
);

do $$
declare existing_job bigint;
begin
  select jobid into existing_job from cron.job where jobname='mizan-expire-service-listings';
  if existing_job is not null then perform cron.unschedule(existing_job); end if;
  perform cron.schedule(
    'mizan-expire-service-listings',
    '0 * * * *',
    $job$
      update public.service_listings sl
      set status='paused',updated_at=now()
      where sl.status='published'
        and not exists (
          select 1 from public.subscriptions s
          where s.user_id=sl.owner_id
            and s.status in ('active','trialing')
            and (s.current_period_end is null or s.current_period_end>now())
        );
    $job$
  );
end $$;
