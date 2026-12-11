-- ShiftPay: make seven-day job-ad expiry effective in the public Career Hub.
-- Ensure the fields used by the expiry process exist even if this migration is applied independently.
alter table public.shiftpay_jobs
  add column if not exists payment_status text not null default 'paid',
  add column if not exists expires_at timestamptz;

alter table public.shiftpay_jobs
  alter column payment_status set default 'unpaid';

-- Existing published paid ads without an expiry get seven days from original creation.
update public.shiftpay_jobs
set expires_at = coalesce(expires_at, created_at + interval '7 days')
where status = 'published'
  and payment_status = 'paid'
  and expires_at is null;

-- Keep public expiry filtering efficient.
create index if not exists shiftpay_jobs_live_expiry_idx
  on public.shiftpay_jobs(expires_at, created_at desc)
  where status = 'published' and payment_status = 'paid';

comment on column public.shiftpay_jobs.expires_at is
  'A paid Career Hub listing is visible only until this timestamp; new paid ads receive seven days from confirmed payment.';
