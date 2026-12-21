
create or replace function public.review_mizan_imported_job(
  p_job_id uuid,
  p_decision text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_decision not in ('approved', 'rejected') then
    raise exception 'Décision invalide';
  end if;

  if not exists (
    select 1 from public.jobs
    where id = p_job_id and source_type = 'partner' and status = 'pending'
  ) then
    raise exception 'Annonce partenaire introuvable ou déjà traitée';
  end if;

  perform set_config('mizan.reviewing', 'on', true);

  if p_decision = 'approved' then
    update public.jobs
    set charter_status = 'approved',
        charter_reviewed_at = now(),
        charter_review_note = coalesce(p_note, ''),
        status = 'active'
    where id = p_job_id and source_type = 'partner' and status = 'pending';
  else
    update public.jobs
    set charter_status = 'rejected',
        charter_reviewed_at = now(),
        charter_review_note = coalesce(p_note, ''),
        status = 'rejected'
    where id = p_job_id and source_type = 'partner' and status = 'pending';
  end if;

  if not found then
    raise exception 'Annonce partenaire introuvable ou déjà traitée';
  end if;
end;
$$;

revoke all on function public.review_mizan_imported_job(uuid, text, text) from public, anon, authenticated;
grant execute on function public.review_mizan_imported_job(uuid, text, text) to service_role;
