-- Guard employer-entered monthly salary ranges at database level.
-- NOT VALID preserves existing legacy/test rows but enforces the rule for new or updated rows.
ALTER TABLE public.shiftpay_jobs
  DROP CONSTRAINT IF EXISTS shiftpay_jobs_salary_range_reasonable;

ALTER TABLE public.shiftpay_jobs
  ADD CONSTRAINT shiftpay_jobs_salary_range_reasonable
  CHECK (
    (salary_min IS NULL AND salary_max IS NULL)
    OR (
      salary_min IS NOT NULL
      AND salary_max IS NOT NULL
      AND salary_min >= 1
      AND salary_max >= salary_min
      AND salary_max <= CASE upper(coalesce(currency, 'MYR'))
        WHEN 'IDR' THEN 1000000000
        WHEN 'JPY' THEN 10000000
        WHEN 'PHP' THEN 5000000
        WHEN 'INR' THEN 10000000
        WHEN 'THB' THEN 5000000
        ELSE 100000
      END
    )
  ) NOT VALID;
