-- MIZAN source provenance and halal-charter publication gate.
alter table public.jobs
  add column if not exists source_type text not null default 'employer'
    check (source_type in ('employer','france_travail','partner')),
  add column if not exists source_name text,
  add column if not exists source_id text,
  add column if not exists source_url text,
  add column if not exists source_updated_at timestamptz,
  add column if not exists company_activity text not null default '',
  add column if not exists products_services text not null default '',
  add column if not exists mission_details text not null default '',
  add column if not exists charter_status text not null default 'pending_review'
    check (charter_status in ('pending_review','approved','rejected')),
  add column if not exists charter_reviewed_at timestamptz,
  add column if not exists charter_review_note text;

create unique index if not exists jobs_source_dedup_idx
  on public.jobs (source_type, source_id)
  where source_id is not null;
create index if not exists jobs_charter_public_idx
  on public.jobs (charter_status, status, created_at desc);

create or replace function public.enforce_mizan_charter_activation()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.status = 'active' and (
    new.charter_status <> 'approved' or new.charter_reviewed_at is null
  ) then
    raise exception 'MIZAN: une offre doit être validée selon la charte avant publication';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_mizan_charter_activation on public.jobs;
create trigger enforce_mizan_charter_activation
before insert or update of status, charter_status, charter_reviewed_at
on public.jobs for each row
execute function public.enforce_mizan_charter_activation();

create or replace function public.protect_mizan_charter_review()
returns trigger language plpgsql set search_path = public, pg_temp as $$
declare
  request_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  if request_role <> 'service_role' then
    if tg_op = 'INSERT' then
      new.charter_status := 'pending_review';
      new.charter_reviewed_at := null;
      new.charter_review_note := null;
    elsif new.charter_status is distinct from old.charter_status
      or new.charter_reviewed_at is distinct from old.charter_reviewed_at
      or new.charter_review_note is distinct from old.charter_review_note then
      raise exception 'MIZAN: les décisions de la charte sont réservées à la modération';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_mizan_charter_review on public.jobs;
create trigger protect_mizan_charter_review
before insert or update on public.jobs
for each row execute function public.protect_mizan_charter_review();

comment on column public.jobs.charter_status is
  'MIZAN charter review state. Only trusted server-side moderation may approve an offer.';
comment on column public.jobs.source_url is
  'Original listing URL; preserve provenance and direct users to the source when required.';
