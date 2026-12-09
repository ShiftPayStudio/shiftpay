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