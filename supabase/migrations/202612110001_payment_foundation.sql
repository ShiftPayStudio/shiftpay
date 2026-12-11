-- ShiftPay payment foundation (additive migration).
-- Does not alter attendance, calculator, applications, profiles or Premium UI.
create table if not exists public.shiftpay_payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('premium_monthly','premium_yearly','job_ad')),
  provider text not null check (provider in ('toyyibpay','stripe')),
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'MYR' check (char_length(currency) = 3),
  status text not null default 'pending' check (status in ('pending','paid','failed','expired')),
  external_reference text not null unique,
  provider_bill_code text,
  provider_checkout_id text,
  job_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists shiftpay_payment_orders_user_created_idx
  on public.shiftpay_payment_orders(user_id, created_at desc);
create index if not exists shiftpay_payment_orders_provider_bill_idx
  on public.shiftpay_payment_orders(provider, provider_bill_code);
create index if not exists shiftpay_payment_orders_job_idx
  on public.shiftpay_payment_orders(job_id);

alter table public.shiftpay_payment_orders enable row level security;
drop policy if exists "Users can view their own payment orders" on public.shiftpay_payment_orders;
create policy "Users can view their own payment orders"
  on public.shiftpay_payment_orders for select to authenticated
  using (user_id = auth.uid());

-- Existing vacancies are grandfathered as paid so this migration does not
-- unexpectedly block existing listings. New submissions default to unpaid.
alter table public.shiftpay_jobs
  add column if not exists payment_status text not null default 'paid',
  add column if not exists payment_provider text,
  add column if not exists payment_order_id uuid references public.shiftpay_payment_orders(id),
  add column if not exists paid_at timestamptz,
  add column if not exists expires_at timestamptz;

alter table public.shiftpay_jobs
  alter column payment_status set default 'unpaid';

create or replace function public.shiftpay_guard_paid_job_publication()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'published' and coalesce(old.status, '') <> 'published' then
    if new.payment_status <> 'paid' then
      raise exception 'Payment is required before this vacancy can be published';
    end if;
    new.expires_at := now() + interval '7 days';
  end if;
  return new;
end;
$$;

drop trigger if exists shiftpay_paid_job_publication_guard on public.shiftpay_jobs;
create trigger shiftpay_paid_job_publication_guard
before update of status on public.shiftpay_jobs
for each row execute function public.shiftpay_guard_paid_job_publication();

-- Service-role Edge Functions perform all writes to payment orders and payment state.
