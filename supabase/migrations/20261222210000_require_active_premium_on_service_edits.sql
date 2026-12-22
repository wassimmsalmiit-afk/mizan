-- Any published service listing must belong to a user with a current Premium subscription.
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

  if new.status = 'published' then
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
