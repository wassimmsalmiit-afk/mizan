create extension if not exists pg_cron;

create table if not exists private.mizan_import_tokens (
  name text primary key,
  token_hash text not null,
  created_at timestamptz not null default now()
);
alter table private.mizan_import_tokens enable row level security;
revoke all on table private.mizan_import_tokens from public, anon, authenticated;

create or replace function public.validate_mizan_import_token(p_token text)
returns boolean
language sql
security definer
set search_path = pg_catalog, private, extensions
as $$
  select exists (
    select 1
    from private.mizan_import_tokens
    where name = 'scheduled-yubhub'
      and token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
  );
$$;
revoke all on function public.validate_mizan_import_token(text) from public, anon, authenticated;
grant execute on function public.validate_mizan_import_token(text) to service_role;

do $$
declare
  import_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  insert into private.mizan_import_tokens(name, token_hash)
  values ('scheduled-yubhub', encode(extensions.digest(import_token, 'sha256'), 'hex'))
  on conflict (name) do update set token_hash = excluded.token_hash, created_at = now();

  perform vault.create_secret(import_token, 'mizan_import_token');
  perform vault.create_secret('https://hdaptjzsraxanmdzxfyy.supabase.co', 'mizan_project_url');
  perform vault.create_secret('sb_publishable_EYEdleCaSlLgiBxnXKKBGg_3FVRWQan', 'mizan_publishable_key');
end;
$$;

select cron.schedule(
  'mizan-yubhub-import',
  '0 */6 * * *',
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'mizan_project_url')
             || '/functions/v1/scheduled-yubhub-import',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'mizan_publishable_key')
      ),
      body := jsonb_build_object(
        'token', (select decrypted_secret from vault.decrypted_secrets where name = 'mizan_import_token')
      ),
      timeout_milliseconds := 60000
    );
  $$
);
