-- ShiftPay Jobs database setup
-- Run this entire script once in Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.shiftpay_jobs (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  company_name text not null check (char_length(company_name) between 2 and 120),
  country text not null,
  city text,
  category text not null,
  job_type text not null check (job_type in ('Full-time','Part-time','Contract','Temporary','Internship')),
  workplace text not null check (workplace in ('On-site','Hybrid','Remote')),
  salary_min numeric(12,2),
  salary_max numeric(12,2),
  currency text not null default 'MYR',
  description text not null check (char_length(description) between 30 and 10000),
  contact_email text not null,
  status text not null default 'pending' check (status in ('pending','published','rejected','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shiftpay_jobs_public_idx
  on public.shiftpay_jobs(status, created_at desc);
create index if not exists shiftpay_jobs_employer_idx
  on public.shiftpay_jobs(employer_id, created_at desc);

create table if not exists public.shiftpay_job_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.shiftpay_jobs(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  applicant_name text not null check (char_length(applicant_name) between 2 and 100),
  applicant_email text not null,
  cover_letter text not null check (char_length(cover_letter) between 20 and 5000),
  resume_url text,
  status text not null default 'received' check (status in ('received','reviewing','shortlisted','rejected')),
  created_at timestamptz not null default now(),
  unique(job_id, applicant_id)
);

create index if not exists shiftpay_job_applications_job_idx
  on public.shiftpay_job_applications(job_id, created_at desc);
create index if not exists shiftpay_job_applications_applicant_idx
  on public.shiftpay_job_applications(applicant_id, created_at desc);

alter table public.shiftpay_jobs enable row level security;
alter table public.shiftpay_job_applications enable row level security;

drop policy if exists "Public can read published ShiftPay jobs" on public.shiftpay_jobs;
create policy "Public can read published ShiftPay jobs"
on public.shiftpay_jobs for select
using (status = 'published' or employer_id = auth.uid());

drop policy if exists "Employers can create pending ShiftPay jobs" on public.shiftpay_jobs;
create policy "Employers can create pending ShiftPay jobs"
on public.shiftpay_jobs for insert to authenticated
with check (employer_id = auth.uid() and status = 'pending');

drop policy if exists "Employers can edit pending ShiftPay jobs" on public.shiftpay_jobs;
create policy "Employers can edit pending ShiftPay jobs"
on public.shiftpay_jobs for update to authenticated
using (employer_id = auth.uid() and status = 'pending')
with check (employer_id = auth.uid() and status = 'pending');

drop policy if exists "Employers can delete pending ShiftPay jobs" on public.shiftpay_jobs;
create policy "Employers can delete pending ShiftPay jobs"
on public.shiftpay_jobs for delete to authenticated
using (employer_id = auth.uid() and status = 'pending');

drop policy if exists "Applicants and employers can read relevant applications" on public.shiftpay_job_applications;
create policy "Applicants and employers can read relevant applications"
on public.shiftpay_job_applications for select to authenticated
using (
  applicant_id = auth.uid()
  or exists (
    select 1 from public.shiftpay_jobs j
    where j.id = job_id and j.employer_id = auth.uid()
  )
);

drop policy if exists "Authenticated users can apply to published jobs" on public.shiftpay_job_applications;
create policy "Authenticated users can apply to published jobs"
on public.shiftpay_job_applications for insert to authenticated
with check (
  applicant_id = auth.uid()
  and exists (
    select 1 from public.shiftpay_jobs j
    where j.id = job_id and j.status = 'published' and j.employer_id <> auth.uid()
  )
);

drop policy if exists "Employers can update application status" on public.shiftpay_job_applications;
create policy "Employers can update application status"
on public.shiftpay_job_applications for update to authenticated
using (
  exists (
    select 1 from public.shiftpay_jobs j
    where j.id = job_id and j.employer_id = auth.uid()
  )
)
with check (
  status in ('received','reviewing','shortlisted','rejected')
);

-- New employer posts are intentionally pending. Review them before publishing:
-- update public.shiftpay_jobs set status = 'published' where id = 'JOB_UUID';

-- Supabase table privileges (RLS policies above still control which rows are accessible).
grant usage on schema public to anon, authenticated;
grant select on table public.shiftpay_jobs to anon, authenticated;
grant insert, update, delete on table public.shiftpay_jobs to authenticated;
grant select, insert, update on table public.shiftpay_job_applications to authenticated;

-- Secure ShiftPay admin access. Admin membership is managed in SQL, never by the public client.
create table if not exists public.shiftpay_job_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.shiftpay_job_admins enable row level security;

drop policy if exists "Admins can read their own membership" on public.shiftpay_job_admins;
create policy "Admins can read their own membership"
on public.shiftpay_job_admins for select to authenticated
using (user_id = auth.uid());

create or replace function public.is_shiftpay_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shiftpay_job_admins a
    where a.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_shiftpay_admin() from public;
grant execute on function public.is_shiftpay_admin() to authenticated;

drop policy if exists "ShiftPay admins can read all jobs" on public.shiftpay_jobs;
create policy "ShiftPay admins can read all jobs"
on public.shiftpay_jobs for select to authenticated
using (public.is_shiftpay_admin());

drop policy if exists "ShiftPay admins can review jobs" on public.shiftpay_jobs;
create policy "ShiftPay admins can review jobs"
on public.shiftpay_jobs for update to authenticated
using (public.is_shiftpay_admin())
with check (public.is_shiftpay_admin());

grant select on table public.shiftpay_job_admins to authenticated;

-- Assign the first ShiftPay admin to the signed-in owner account shown in the setup.
-- This inserts nothing if the email is not registered in this Supabase project.
insert into public.shiftpay_job_admins (user_id)
select id from auth.users
where lower(email) = lower('ihaiqalmustaqim27@gmail.com')
on conflict (user_id) do nothing;
