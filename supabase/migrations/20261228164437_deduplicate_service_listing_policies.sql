drop policy if exists "Public can view published service listings" on public.service_listings;
drop policy if exists "Premium users can create service listings" on public.service_listings;
drop policy if exists "Owners can update service listings" on public.service_listings;
drop policy if exists "Owners can delete service listings" on public.service_listings;