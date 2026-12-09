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
  and exists (
    select 1 from public.shiftpay_jobs j
    where j.id = job_id and j.employer_id = auth.uid()
  )
);

-- Allow each employer to edit or delete only their own vacancies.
drop policy if exists "Employers can update own jobs" on public.shiftpay_jobs;
create policy "Employers can update own jobs"
on public.shiftpay_jobs
for update to authenticated
using (employer_id = auth.uid())
with check (employer_id = auth.uid());

drop policy if exists "Employers can delete own jobs" on public.shiftpay_jobs;
create policy "Employers can delete own jobs"
on public.shiftpay_jobs
for delete to authenticated
using (employer_id = auth.uid());

-- Store an optional snapshot of the applicant's job seeker profile with each application.
alter table public.shiftpay_job_applications
add column if not exists applicant_profile jsonb;
