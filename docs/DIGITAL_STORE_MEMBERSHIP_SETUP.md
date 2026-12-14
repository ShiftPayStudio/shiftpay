# Digital Store membership setup

The Digital Store account panel uses Supabase Auth for sign-up/sign-in and reads only the signed-in user's row from `public.digital_store_memberships`.

## Database setup

Apply the migration:

`supabase/migrations/20261214013000_digital_store_memberships.sql`

The migration creates a separate entitlement table. It deliberately does **not** reuse ShiftPay Premium subscriptions, and it does not enable client-side membership activation.

## Security model

- Signed-in users can read only their own membership row.
- Anonymous users cannot read membership rows.
- Browser clients cannot insert, update or delete entitlements.
- A future trusted server-side process must create/extend membership only after payment verification. That is item 4 and is intentionally not implemented here.
- Until a membership row is created by trusted server-side code, the account should show no active membership.

## Account panel behaviour

- Sign-up and sign-in use the existing Supabase Auth project.
- The panel displays active, expired, cancelled, inactive or unavailable states based on the separate Digital Store table.
- If the migration has not been applied, the panel reports that status cannot be read; it must not assume the user has paid.
