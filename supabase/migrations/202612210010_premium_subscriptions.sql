-- MIZAN Premium subscriptions: only trusted Stripe webhooks write subscription state.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text unique,
  status text not null default 'inactive'
    check (status in ('inactive','incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused')),
  price_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;
drop policy if exists "Users can read their own subscription" on public.subscriptions;
create policy "Users can read their own subscription"
on public.subscriptions for select to authenticated
using ((select auth.uid()) = user_id);
create index if not exists subscriptions_status_period_idx
on public.subscriptions (status, current_period_end);
