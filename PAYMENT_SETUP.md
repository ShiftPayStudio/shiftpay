# ShiftPay payment gateway setup

The payment frontend is now connected to the unified `create-payment` endpoint. Do not enable or test checkout until the SQL migration and all Edge Functions are deployed and the Sandbox checks pass.

## Payment routing
- Malaysia payer (MY): toyyibPay.
- Payers in other countries: Stripe.
- Premium monthly: RM20 / 30 days.
- Premium yearly: RM250 / 365 days.
- Career Hub employer listing: RM9 advertisement + RM1 service fee = RM10 total for 7 days (one-time payment).
- A verified RM10 payment (RM9 advertisement + RM1 service fee) publishes the listing automatically for seven days. Admins can still reject pending unpaid submissions.

## Deploy order
1. Run the migrations in order: `202612110001_payment_foundation.sql`, `202612110002_auto_publish_paid_jobs.sql`, `202612110003_job_ad_expiry.sql`, then `202612110004_service_role_job_permissions.sql` and `202612120006_job_ad_auto_expiry_cron.sql` in Supabase SQL Editor.
2. Deploy Edge Functions: `create-payment`, `toyyibpay-callback`, and `stripe-webhook`.
3. Confirm Supabase platform environment variables are available to Edge Functions: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
4. Set these function secrets in Supabase (never commit secret values):
   - `SHIFT_PAY_SITE_URL=https://shiftpaystudio.github.io/shiftpay`
   - `TOYYIBPAY_USER_SECRET_KEY`
   - `TOYYIBPAY_CATEGORY_CODE`
   - `TOYYIBPAY_BASE_URL=https://dev.toyyibpay.com` for Sandbox; use `https://toyyibpay.com` only after Live approval.
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET` (after creating the webhook endpoint in Stripe)
   - `STRIPE_PRICE_PREMIUM_MONTHLY=price_1Ujve3CTo0ltpFrSfmaYnKm1`
   - `STRIPE_PRICE_PREMIUM_YEARLY=price_1Ujve3CTo0ltpFrSNE1DADUf`
5. Configure Stripe webhook endpoint:
   `https://sfiovkercsdxvbwpnbup.supabase.co/functions/v1/stripe-webhook`
   Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `customer.subscription.updated`, and `customer.subscription.deleted`.
6. Keep toyyibPay in Sandbox until the test bill, callback signature, transaction verification, and Premium activation/expiry checks pass.

## Security and behavior
- The browser calls `create-payment` with the signed-in Supabase access token.
- Provider secrets and the Supabase service-role key must stay in Supabase Function Secrets only.
- toyyibPay callback signatures are verified, then transactions are independently checked using Get Bill Transactions.
- Stripe webhook signatures are verified before payment state changes.
- A verified RM10 payment (RM9 advertisement + RM1 service fee) publishes a job ad automatically for seven days. Expired listings are marked expired by the scheduled database job and can be renewed from My job posts with a new payment. Admins can reject unpaid pending submissions; paid pending listings may be manually approved if they are awaiting review.
- Existing job listings are grandfathered as paid by the additive migration; new listings default to unpaid.\n- Career Hub shows an in-app reminder when a paid listing is within 24 hours of expiry. Expired listings show a renewal action; renewal starts a new RM10 payment and a fresh seven-day period after provider verification. Email delivery is not configured in this release.
- Payment orders are written by Edge Functions using the service role. Users can only read their own payment orders.

## Current status
- Frontend checkout calls are connected in `premium.js` and `jobs.html`.
- The GitHub source contains the updated payment function and permission migration. GitHub commits do not deploy Supabase Edge Functions; the active function version and applied migrations must be verified in Supabase before checkout is enabled.
- The Career Hub checkout button checks for function version `shiftpay-create-payment-2026-12-12-v11` and will block checkout if an older function responds.
- Do not use the payment buttons until the v11 function, all migrations, callback functions and Sandbox tests are confirmed active.
- toyyibPay secrets have been added for Sandbox. Stripe secrets still need to be added before international checkout can work.
