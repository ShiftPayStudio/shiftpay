-- ShiftPay Career Hub: automatically expire paid listings after seven days.
-- Run this migration in the connected Supabase project before enabling renewals.

create extension if not exists pg_cron with schema pg_catalog;

create or replace function public.shiftpay_expire_job_ads()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  expired_count integer := 0;
begin
  update public.shiftpay_jobs
     set status = 'expired'
   where status = 'published'
     and payment_status = 'paid'
     and expires_at is not null
     and expires_at <= now();

  get diagnostics expired_count = row_count;
  return expired_count;
end;
$$;

revoke all on function public.shiftpay_expire_job_ads() from public;
grant execute on function public.shiftpay_expire_job_ads() to service_role;

-- Schedule once per 15 minutes. Re-running this migration replaces the same job.
do $$
declare
  existing_job record;
begin
  for existing_job in
    select jobid from cron.job where jobname = 'shiftpay-expire-job-ads'
  loop
    perform cron.unschedule(existing_job.jobid);
  end loop;

  perform cron.schedule(
    'shiftpay-expire-job-ads',
    '*/15 * * * *',
    'select public.shiftpay_expire_job_ads();'
  );
end;
$$;

comment on function public.shiftpay_expire_job_ads() is
  'Hides paid Career Hub job advertisements once their seven-day expires_at timestamp is reached.';
