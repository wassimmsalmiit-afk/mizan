-- Partial matching makes short searches such as "info" find "information technology" in descriptions.
create extension if not exists pg_trgm with schema extensions;
alter table public.jobs
add column if not exists search_text text generated always as (
  lower(
    coalesce(title,'')||' '||coalesce(company_name,'')||' '||coalesce(city,'')||' '||
    coalesce(activity_sector,'')||' '||coalesce(description,'')||' '||
    coalesce(mission_details,'')||' '||coalesce(company_activity,'')||' '||coalesce(products_services,'')
  )
) stored;
create index if not exists jobs_search_text_trgm_idx
on public.jobs using gin (search_text extensions.gin_trgm_ops);
