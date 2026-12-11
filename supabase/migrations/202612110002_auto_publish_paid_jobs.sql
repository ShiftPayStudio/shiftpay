-- Automatically publish already-paid job advertisements and expire each
-- listing seven days after publication.
update public.shiftpay_jobs
set
  status = 'published',
  expires_at = coalesce(expires_at, now() + interval '7 days')
where payment_status = 'paid'
  and status = 'pending';

create index if not exists shiftpay_jobs_published_expiry_idx
  on public.shiftpay_jobs(status, expires_at);
