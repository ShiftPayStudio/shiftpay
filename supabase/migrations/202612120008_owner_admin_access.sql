-- ShiftPay owner/admin access list used by Career Hub and Revenue Console.
-- An owner row must be explicitly seeded for the verified Supabase Auth user.
create table if not exists public.shiftpay_job_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.shiftpay_job_admins enable row level security;
revoke all on public.shiftpay_job_admins from anon, authenticated;
grant select on public.shiftpay_job_admins to authenticated;

drop policy if exists "Admins can view their own admin membership" on public.shiftpay_job_admins;
create policy "Admins can view their own admin membership"
  on public.shiftpay_job_admins
  for select
  to authenticated
  using (user_id = auth.uid());

comment on table public.shiftpay_job_admins is
  'Explicit allowlist of authenticated ShiftPay owner/admin user IDs. Seed only after verifying the account identity.';
