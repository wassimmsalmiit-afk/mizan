-- Add Pinpoint public job-board feed support to the ATS directory.
alter table public.mizan_ats_board_directory drop constraint if exists mizan_ats_board_directory_provider_check;
alter table public.mizan_ats_board_directory add constraint mizan_ats_board_directory_provider_check
check (provider = any (array['greenhouse','lever','ashby','workable','recruitee','teamtailor','personio','pinpoint']::text[]));
