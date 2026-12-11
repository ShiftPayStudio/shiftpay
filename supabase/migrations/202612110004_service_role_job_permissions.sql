-- ShiftPay: explicit table privileges for payment Edge Functions.
-- Service-role access bypasses RLS, but PostgreSQL table grants are still required.
-- This fixes SQLSTATE 42501 (permission denied) when create-payment/callbacks
-- access shiftpay_jobs, shiftpay_payment_orders or subscriptions.
grant usage on schema public to service_role;
grant select, update on table public.shiftpay_jobs to service_role;
grant select, insert, update on table public.shiftpay_payment_orders to service_role;
grant select, insert, update on table public.subscriptions to service_role;
