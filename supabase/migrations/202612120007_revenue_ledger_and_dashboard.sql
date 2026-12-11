-- ShiftPay verified revenue ledger and RM10K owner dashboard.
-- Only service-role payment webhooks may write ledger events.
create table if not exists public.shiftpay_revenue_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('toyyibpay','stripe')),
  provider_event_id text not null unique,
  purpose text not null check (purpose in ('premium_monthly','premium_yearly','job_ad')),
  user_id uuid references auth.users(id) on delete set null,
  payment_order_id uuid references public.shiftpay_payment_orders(id) on delete set null,
  amount_cents bigint not null check (amount_cents > 0),
  currency text not null default 'MYR' check (char_length(currency) = 3),
  paid_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists shiftpay_revenue_events_paid_at_idx
  on public.shiftpay_revenue_events(paid_at desc);
create index if not exists shiftpay_revenue_events_purpose_paid_idx
  on public.shiftpay_revenue_events(purpose, paid_at desc);

alter table public.shiftpay_revenue_events enable row level security;
revoke all on public.shiftpay_revenue_events from anon, authenticated;
grant select, insert on public.shiftpay_revenue_events to service_role;

create or replace function public.shiftpay_revenue_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  month_start timestamptz := date_trunc('month', now());
  revenue_total bigint := 0;
  premium_total bigint := 0;
  career_total bigint := 0;
  event_total bigint := 0;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.shiftpay_job_admins
    where user_id = auth.uid()
  ) then
    raise exception 'Owner access required';
  end if;

  select
    coalesce(sum(amount_cents), 0),
    coalesce(sum(amount_cents) filter (where purpose in ('premium_monthly','premium_yearly')), 0),
    coalesce(sum(amount_cents) filter (where purpose = 'job_ad'), 0),
    count(*)
  into revenue_total, premium_total, career_total, event_total
  from public.shiftpay_revenue_events
  where currency = 'MYR'
    and paid_at >= month_start
    and paid_at < month_start + interval '1 month';

  return jsonb_build_object(
    'monthStart', month_start,
    'targetCents', 1000000,
    'revenueCents', revenue_total,
    'premiumCents', premium_total,
    'careerHubCents', career_total,
    'eventCount', event_total,
    'byDay', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'day', to_char(days.day, 'YYYY-MM-DD'),
          'amountCents', coalesce(d.amount_cents, 0)
        ) order by days.day
      )
      from generate_series(month_start::date, current_date, interval '1 day') as days(day)
      left join (
        select paid_at::date as day, sum(amount_cents) as amount_cents
        from public.shiftpay_revenue_events
        where currency = 'MYR'
          and paid_at >= month_start
          and paid_at < month_start + interval '1 month'
        group by paid_at::date
      ) d on d.day = days.day::date
    ), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(row_to_json(r))
      from (
        select purpose, amount_cents, currency, paid_at, provider
        from public.shiftpay_revenue_events
        where currency = 'MYR'
          and paid_at >= month_start
          and paid_at < month_start + interval '1 month'
        order by paid_at desc
        limit 12
      ) r
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.shiftpay_revenue_dashboard() from public, anon;
grant execute on function public.shiftpay_revenue_dashboard() to authenticated;

comment on table public.shiftpay_revenue_events is
  'Immutable ledger of verified ShiftPay customer payments; unique provider event IDs prevent duplicate revenue counting.';
comment on function public.shiftpay_revenue_dashboard() is
  'Returns current-month verified MYR revenue and progress to RM10,000 only to users listed in shiftpay_job_admins.';
