# ShiftPay payment gateway setup

This is an additive backend foundation. It does not change the public site or any existing app module until the frontend is deliberately connected.

## Routing
- Malaysia (MY): toyyibPay.
- All other countries: Stripe.
- Premium monthly: RM20 / 30 days via toyyibPay; Stripe recurring price ID for international customers.
- Premium yearly: RM250 / 365 days via toyyibPay; Stripe recurring price ID for international customers.
- Career Hub employer listing: RM15 one-time for 7 days.

The Malaysia Premium amounts match the current Premium checkout UI in `premium.js`. Confirm the Stripe price IDs and currencies in Stripe Dashboard before enabling international checkout.

## Deploy order
1. Run `supabase/migrations/202612110001_payment_foundation.sql` in Supabase SQL Editor.
2. Deploy Edge Functions: `create-payment`, `toyyibpay-callback`, `stripe-webhook`.
3. Set function secrets (never commit these values):
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SHIFT_PAY_SITE_URL=https://shiftpaystudio.github.io/shiftpay`
   - `TOYYIBPAY_USER_SECRET_KEY`
   - `TOYYIBPAY_CATEGORY_CODE`
   - `TOYYIBPAY_BASE_URL=https://dev.toyyibpay.com` for Sandbox; use `https://toyyibpay.com` only after Live approval.
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`
   - `STRIPE_PRICE_PREMIUM_MONTHLY`
   - `STRIPE_PRICE_PREMIUM_YEARLY`
4. Configure Stripe webhook endpoint:
   `https://sfiovkercsdxvbwpnbup.supabase.co/functions/v1/stripe-webhook`
   Subscribe to `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, and `customer.subscription.deleted`.
5. Keep toyyibPay in Sandbox until the test bill, callback hash, transaction verification and subscription expiry tests pass.

## Security notes
- The browser must call `create-payment` with the signed-in Supabase access token.
- Provider secrets and the Supabase service-role key stay in Supabase Function Secrets only.
- toyyibPay callback is verified using the documented MD5 callback formula, then independently checked with Get Bill Transactions before the order is marked paid.
- Stripe webhook signatures are verified before any order or entitlement update.
- Do not activate payment on the website until the SQL migration and all three functions have been deployed and tested.

## Current integration status
Backend source files are provided, but not deployed to Supabase. The existing frontend is not yet switched over: `premium.js` still references its older `create-checkout` endpoint, and `jobs.html` still inserts employer jobs without initiating checkout. These frontend connections are a separate next step after Sandbox credentials and Supabase deployment are ready.
