-- Harden moderator RPC exposure and consolidate job SELECT policies.
drop policy if exists jobs_read_for_mizan_moderators on public.jobs;
drop policy if exists jobs_read_active_or_own on public.jobs;
create policy jobs_read_active_or_own on public.jobs
for select
using (
  status = 'active'
  or exists (
    select 1 from public.employer_profiles e
    where e.id = employer_id and e.owner_id = (select auth.uid())
  )
  or exists (
    select 1 from private.mizan_moderators m
    where m.user_id = (select auth.uid())
  )
);

create or replace function private.is_mizan_moderator()
returns boolean language sql stable security definer
set search_path = public, private, pg_temp as $$
  select exists (select 1 from private.mizan_moderators where user_id = auth.uid());
$$;
revoke all on function private.is_mizan_moderator() from public, anon;
grant execute on function private.is_mizan_moderator() to authenticated;

create or replace function public.is_mizan_moderator()
returns boolean language sql stable security invoker
set search_path = public, private, pg_temp as $$
  select private.is_mizan_moderator();
$$;
revoke all on function public.is_mizan_moderator() from public, anon;
grant execute on function public.is_mizan_moderator() to authenticated;

create or replace function private.review_mizan_job(p_job_id uuid,p_decision text,p_note text default null)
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
revoke all on function private.review_mizan_job(uuid,text,text) from public, anon;
grant execute on function private.review_mizan_job(uuid,text,text) to authenticated;

create or replace function public.review_mizan_job(p_job_id uuid,p_decision text,p_note text default null)
returns void language plpgsql security invoker
set search_path = public, private, pg_temp as $$
begin
  perform private.review_mizan_job(p_job_id,p_decision,p_note);
end;
$$;
revoke all on function public.review_mizan_job(uuid,text,text) from public, anon;
grant execute on function public.review_mizan_job(uuid,text,text) to authenticated;
