-- ShiftPayStudio Digital Store membership status
-- Payment creation and membership activation remain server-only and are intentionally not included here.

create table if not exists public.digital_store_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  plan_code text not null default 'studio_monthly'
    check (plan_code in ('studio_monthly', 'studio_annual')),
  status text not null default 'inactive'
    check (status in ('inactive', 'active', 'expired', 'cancelled')),
  starts_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint digital_store_memberships_valid_dates
    check (expires_at is null or starts_at is null or expires_at > starts_at)
);

create index if not exists digital_store_memberships_user_status_idx
  on public.digital_store_memberships (user_id, status);

alter table public.digital_store_memberships enable row level security;

drop policy if exists "Members can read their own Digital Store membership"
  on public.digital_store_memberships;

create policy "Members can read their own Digital Store membership"
  on public.digital_store_memberships
  for select
  to authenticated
  using (auth.uid() = user_id);

revoke all on table public.digital_store_memberships from anon, authenticated;
grant select on table public.digital_store_memberships to authenticated;

comment on table public.digital_store_memberships is
  'Digital Store member entitlements. Clients may read only their own row; activation and renewal must be performed by trusted server-side code after verified payment.';
