-- Ensure the paid local-services feature has a durable schema, owner-scoped RLS,
-- and a server-side charter/Premium gate. This is safe to re-run.
create table if not exists public.service_listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null,
  description text not null,
  city text not null,
  service_area text not null default '',
  price_text text not null default '',
  contact_phone text not null default '',
  contact_email text not null default '',
  status text not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.service_listings
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists owner_id uuid references auth.users(id) on delete cascade,
  add column if not exists title text not null default '',
  add column if not exists category text not null default 'Autre',
  add column if not exists description text not null default '',
  add column if not exists city text not null default '',
  add column if not exists service_area text not null default '',
  add column if not exists price_text text not null default '',
  add column if not exists contact_phone text not null default '',
  add column if not exists contact_email text not null default '',
  add column if not exists status text not null default 'published',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.service_listings enable row level security;
revoke all on public.service_listings from public;
revoke all on public.service_listings from anon;
revoke all on public.service_listings from authenticated;
grant select on public.service_listings to anon, authenticated;
grant insert, update, delete on public.service_listings to authenticated;

drop policy if exists service_listings_public_read on public.service_listings;
create policy service_listings_public_read on public.service_listings
for select to anon using (status = 'published');

drop policy if exists service_listings_authenticated_read on public.service_listings;
create policy service_listings_authenticated_read on public.service_listings
for select to authenticated
using (status = 'published' or owner_id = (select auth.uid()));

drop policy if exists service_listings_insert_own on public.service_listings;
create policy service_listings_insert_own on public.service_listings
for insert to authenticated
with check (owner_id = (select auth.uid()) and status = 'published');

drop policy if exists service_listings_update_own on public.service_listings;
create policy service_listings_update_own on public.service_listings
for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

drop policy if exists service_listings_delete_own on public.service_listings;
create policy service_listings_delete_own on public.service_listings
for delete to authenticated
using (owner_id = (select auth.uid()));

-- Restrictive guards ensure any older permissive policy cannot widen access.
drop policy if exists service_listings_public_visibility_guard on public.service_listings;
create policy service_listings_public_visibility_guard on public.service_listings
as restrictive for select to anon using (status = 'published');
drop policy if exists service_listings_auth_visibility_guard on public.service_listings;
create policy service_listings_auth_visibility_guard on public.service_listings
as restrictive for select to authenticated
using (status = 'published' or owner_id = (select auth.uid()));
drop policy if exists service_listings_insert_guard on public.service_listings;
create policy service_listings_insert_guard on public.service_listings
as restrictive for insert to authenticated
with check (owner_id = (select auth.uid()) and status = 'published');
drop policy if exists service_listings_update_guard on public.service_listings;
create policy service_listings_update_guard on public.service_listings
as restrictive for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));
drop policy if exists service_listings_delete_guard on public.service_listings;
create policy service_listings_delete_guard on public.service_listings
as restrictive for delete to authenticated
using (owner_id = (select auth.uid()));

create index if not exists service_listings_public_city_category_idx
  on public.service_listings(status, city, category, created_at desc);
create index if not exists service_listings_owner_created_idx
  on public.service_listings(owner_id, created_at desc);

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
    'paypal','banque','banques','bank','banks','banking','riba',
    'finance','financial','fintech','investment','insurance','crypto',
    'payment processor','payments','pret a interet','prets a interet',
    'credit a interet','credits a interet','interest based','interest-based',
    'interest bearing','interest-bearing','conventional banking',
    'conventional finance','finance conventionnelle','loan','loans',
    'lending','lender','mortgage','mortgages',
    'music','musique','musician','musicians','musicien','musicienne',
    'musical','dj','disc jockey','singer','songwriter','composer',
    'record label','recording studio','music producer','music production',
    'sound engineer','audio engineer','music teacher','music school',
    'concert promoter','tour manager','sacem','spotify','deezer',
    'alcool','alcohol','biere','beer','vin','wine','spiritueux',
    'brasserie','brewery','distillery','tabac','tobacco','cigarette',
    'vape','vaping','nicotine','casino','gambling','betting',
    'pari sportif','jeux d argent','armement','armes','weapon','weapons',
    'firearm','ammunition','pornographie','porn','pornography',
    'adult content','adult entertainment','porc','pork','charcuterie',
    'supermarche','supermarches','supermarket','supermarkets',
    'hypermarche','hypermarches','hypermarket','hypermarkets',
    'grocery store','grocery stores','superstore','superstores',
    'carrefour','auchan','lidl','aldi','leclerc','intermarche',
    'monoprix','franprix','super u','netto','cora'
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

drop trigger if exists enforce_mizan_service_listing_charter on public.service_listings;
create trigger enforce_mizan_service_listing_charter
before insert or update on public.service_listings
for each row execute function public.enforce_mizan_service_listing_charter();

drop trigger if exists service_listings_updated_at on public.service_listings;
create trigger service_listings_updated_at
before update on public.service_listings
for each row execute function public.set_updated_at();
