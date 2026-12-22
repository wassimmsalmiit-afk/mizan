-- Full-text search across titles, companies, locations and job descriptions.
alter table public.jobs
add column if not exists search_vector tsvector generated always as (
  setweight(to_tsvector('simple', coalesce(title,'')), 'A') ||
  setweight(to_tsvector('simple', coalesce(company_name,'')), 'B') ||
  setweight(to_tsvector('simple', coalesce(city,'')), 'B') ||
  setweight(to_tsvector('simple', coalesce(activity_sector,'')), 'B') ||
  setweight(to_tsvector('simple', coalesce(description,'')), 'C') ||
  setweight(to_tsvector('simple', coalesce(mission_details,'')), 'C') ||
  setweight(to_tsvector('simple', coalesce(company_activity,'')), 'C') ||
  setweight(to_tsvector('simple', coalesce(products_services,'')), 'C')
) stored;
create index if not exists jobs_search_vector_gin_idx on public.jobs using gin(search_vector);
