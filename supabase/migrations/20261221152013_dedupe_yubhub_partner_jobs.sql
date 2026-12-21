
create or replace function public.dedupe_mizan_yubhub_jobs()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  invalid_pages_rejected integer := 0;
  duplicate_offers_rejected integer := 0;
begin
  perform set_config('mizan.reviewing', 'on', true);

  update public.jobs
  set status = 'rejected',
      charter_status = 'rejected',
      charter_reviewed_at = now(),
      charter_review_note = 'Écartée automatiquement : cette fiche correspond à une page de présentation des avantages de l’entreprise, pas à une offre d’emploi.'
  where source_name = 'YubHub'
    and source_type = 'partner'
    and status in ('active', 'pending')
    and lower(trim(title)) = 'atlassian france benefits'
    and lower(trim(company_name)) = 'atlassian';
  get diagnostics invalid_pages_rejected = row_count;

  with ranked as (
    select
      id,
      row_number() over (
        partition by
          lower(regexp_replace(trim(title), '\s+', ' ', 'g')),
          lower(regexp_replace(trim(company_name), '\s+', ' ', 'g')),
          lower(regexp_replace(trim(split_part(coalesce(city, ''), ',', 1)), '\s+', ' ', 'g'))
        order by
          case when status = 'active' then 0 else 1 end,
          created_at asc,
          id
      ) as duplicate_rank
    from public.jobs
    where source_name = 'YubHub'
      and source_type = 'partner'
      and status in ('active', 'pending')
  )
  update public.jobs j
  set status = 'rejected',
      charter_status = 'rejected',
      charter_reviewed_at = now(),
      charter_review_note = 'Écartée automatiquement : doublon d’une même offre YubHub (même intitulé, employeur et ville).'
  from ranked r
  where j.id = r.id
    and r.duplicate_rank > 1;
  get diagnostics duplicate_offers_rejected = row_count;

  return jsonb_build_object(
    'invalid_pages_rejected', invalid_pages_rejected,
    'duplicate_offers_rejected', duplicate_offers_rejected
  );
end;
$$;

revoke all on function public.dedupe_mizan_yubhub_jobs() from public, anon, authenticated;
grant execute on function public.dedupe_mizan_yubhub_jobs() to service_role;
