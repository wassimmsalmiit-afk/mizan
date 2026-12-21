create or replace function private.review_mizan_job(p_job_id uuid,p_decision text,p_note text default null)
returns void language plpgsql security definer
set search_path = public, private, pg_temp as $$
declare
  v_flags text[];
  v_company_text text;
  v_job_text text;
  v_excluded_pattern text := '\m(bank|banking|banque|riba)\M|interest[ -]based|interest[ -]bearing|conventional banking|conventional finance|pr[eê]t[s]? [aà] int[eé]r[eê]t[s]?|cr[eé]dit[s]? [aà] int[eé]r[eê]t[s]?|consumer lending|mortgage lending|loan provider|lender|\m(alcohol|beer|wine|spirits|brewery|distillery|winery|tobacco|cigarette|vape|vaping|nicotine|casino|gambling|betting|sportsbook|wager|lottery|weapon|firearm|ammunition|pork|bacon|ham|porn|pornography)\M|adult content|escort service|alcool|bière|vin|spiritueux|tabac|vapoteuse|pari[s]? sportifs|jeux d''argent|armement|armes|munitions|porc|pornographie|contenu adulte';
begin
  if auth.uid() is null or not exists (
    select 1 from private.mizan_moderators where user_id = auth.uid()
  ) then
    raise exception 'Accès réservé à la modération MIZAN';
  end if;

  if p_decision not in ('approved','rejected') then
    raise exception 'Décision invalide';
  end if;

  select moderation_flags,
         lower(concat_ws(' ', company_name, activity_sector, company_activity, products_services)),
         lower(concat_ws(' ', title, description, mission_details))
    into v_flags, v_company_text, v_job_text
    from public.jobs
    where id = p_job_id and status = 'pending'
    for update;

  if not found then
    raise exception 'Annonce introuvable ou déjà traitée';
  end if;

  if p_decision = 'approved' then
    if exists (
      select 1
      from unnest(coalesce(v_flags, '{}'::text[])) as flag(value)
      where flag.value like 'BLOCAGE CHARTE%'
    ) or coalesce(v_company_text, '') ~* v_excluded_pattern
      or coalesce(v_job_text, '') ~* v_excluded_pattern then
      raise exception 'MIZAN : annonce bloquée par la charte (activité exclue ou mots-clés interdits détectés).';
    end if;

    if length(trim(coalesce(p_note, ''))) < 20 then
      raise exception 'MIZAN : un compte rendu de vérification détaillé est obligatoire avant publication.';
    end if;
  end if;

  perform set_config('mizan.reviewing','on',true);

  if p_decision = 'approved' then
    update public.jobs
      set charter_status = 'approved',
          charter_reviewed_at = now(),
          charter_review_note = trim(coalesce(p_note,'')),
          status = 'active'
      where id = p_job_id and status = 'pending';
  else
    update public.jobs
      set charter_status = 'rejected',
          charter_reviewed_at = now(),
          charter_review_note = trim(coalesce(p_note,'')),
          status = 'rejected'
      where id = p_job_id and status = 'pending';
  end if;

  if not found then
    raise exception 'Annonce introuvable ou déjà traitée';
  end if;
end;
$$;