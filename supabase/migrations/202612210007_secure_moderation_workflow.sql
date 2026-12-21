-- Secure moderator membership and job review workflow.
create schema if not exists private;
create table if not exists private.mizan_moderators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table private.mizan_moderators enable row level security;
drop policy if exists mizan_moderators_read_own on private.mizan_moderators;
create policy mizan_moderators_read_own on private.mizan_moderators
for select to authenticated using (user_id = (select auth.uid()));
grant usage on schema private to authenticated;
grant select on private.mizan_moderators to authenticated;

drop policy if exists jobs_read_for_mizan_moderators on public.jobs;
create policy jobs_read_for_mizan_moderators on public.jobs
for select to authenticated
using (exists (
  select 1 from private.mizan_moderators m
  where m.user_id = (select auth.uid())
));

create or replace function public.protect_job_status()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     and coalesce(current_setting('mizan.reviewing', true), '') <> 'on'
     and new.status is distinct from old.status then
    raise exception 'Job publication status is managed by MIZAN moderation';
  end if;
  return new;
end;
$$;

create or replace function public.protect_mizan_charter_review()
returns trigger language plpgsql set search_path = public, pg_temp as $$
declare
  request_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  trusted_review boolean := coalesce(current_setting('mizan.reviewing', true), '') = 'on';
begin
  if request_role <> 'service_role' and not trusted_review then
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

create or replace function public.is_mizan_moderator()
returns boolean language sql stable security definer
set search_path = public, private, pg_temp as $$
  select exists (select 1 from private.mizan_moderators where user_id = auth.uid());
$$;
revoke all on function public.is_mizan_moderator() from public, anon;
grant execute on function public.is_mizan_moderator() to authenticated;

create or replace function public.review_mizan_job(p_job_id uuid,p_decision text,p_note text default null)
returns void language plpgsql security definer
set search_path = public, private, pg_temp as $$
begin
  if auth.uid() is null or not exists (
    select 1 from private.mizan_moderators where user_id = auth.uid()
  ) then raise exception 'Accès réservé à la modération MIZAN'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'Décision invalide'; end if;
  perform set_config('mizan.reviewing','on',true);
  if p_decision = 'approved' then
    update public.jobs set charter_status='approved',charter_reviewed_at=now(),
      charter_review_note=coalesce(p_note,''),status='active'
    where id=p_job_id and status='pending';
  else
    update public.jobs set charter_status='rejected',charter_reviewed_at=now(),
      charter_review_note=coalesce(p_note,''),status='rejected'
    where id=p_job_id and status='pending';
  end if;
  if not found then raise exception 'Annonce introuvable ou déjà traitée'; end if;
end;
$$;
revoke all on function public.review_mizan_job(uuid,text,text) from public, anon;
grant execute on function public.review_mizan_job(uuid,text,text) to authenticated;
