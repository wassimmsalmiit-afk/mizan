create or replace function public.zzzzzzzz_enforce_mizan_finance_music_exclusion()
returns trigger
language plpgsql
set search_path to 'public','pg_temp'
as $function$
declare
  v_context text := lower(concat_ws(' ',
    new.title,
    new.company_name,
    new.activity_sector,
    new.company_activity,
    new.products_services
  ));
  v_flag text := 'BLOCAGE CHARTE — banque / finance / PayPal / musique / jeux d’argent exclus';
begin
  if new.status = 'rejected' then
    return new;
  end if;

  if v_context ~* '(^|[^[:alnum:]])(paypal|banque|bancaire(s)?|bank|banking|riba|finance|financial|fintech|investment banking|capital markets|crypto|cryptocurrency|trading platform|trading execution|trading api|sales and trading|head of trading|quantitative research and trading|casino|poker|betting|sports betting|gambling|pari sportif|jeux d.?argent|musique|music|musician|musicians|dj|disc jockey|concert|concerts|record label|recording studio|music producer|music production|sound engineer|audio engineer|spotify|deezer)([^[:alnum:]]|$)' then
    new.status := 'rejected';
    new.charter_status := 'rejected';
    new.charter_reviewed_at := now();
    new.charter_review_note := 'Refus MIZAN : secteur bancaire/financier, crypto-trading, jeux d’argent, PayPal ou activité musicale exclue par la charte.';
    if not (v_flag = any(coalesce(new.moderation_flags, '{}'::text[]))) then
      new.moderation_flags := array_append(coalesce(new.moderation_flags, '{}'::text[]), v_flag);
    end if;
  end if;

  return new;
end;
$function$;

drop trigger if exists zzzzzzzz_enforce_mizan_finance_music_exclusion on public.jobs;
create trigger zzzzzzzz_enforce_mizan_finance_music_exclusion
before insert or update on public.jobs
for each row execute function public.zzzzzzzz_enforce_mizan_finance_music_exclusion();

select set_config('mizan.reviewing', 'on', true);

update public.jobs
set title = title
where status in ('active','pending')
  and charter_status in ('approved','pending_review')
  and lower(concat_ws(' ',title,company_name,activity_sector,company_activity,products_services))
    ~* '(^|[^[:alnum:]])(paypal|banque|bancaire(s)?|bank|banking|riba|finance|financial|fintech|investment banking|capital markets|crypto|cryptocurrency|trading platform|trading execution|trading api|sales and trading|head of trading|quantitative research and trading|casino|poker|betting|sports betting|gambling|pari sportif|jeux d.?argent|musique|music|musician|musicians|dj|disc jockey|concert|concerts|record label|recording studio|music producer|music production|sound engineer|audio engineer|spotify|deezer)([^[:alnum:]]|$)';