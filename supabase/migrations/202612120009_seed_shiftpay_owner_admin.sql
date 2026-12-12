-- Grant the confirmed ShiftPay owner account access to Career Hub admin
-- and the Revenue Console. This deliberately fails if the Auth account is absent,
-- rather than silently leaving the owner without access.
do $$
declare
  owner_id uuid;
begin
  select id into owner_id
  from auth.users
  where lower(email) = lower('ihaiqalmustaqim27@gmail.com')
  limit 1;

  if owner_id is null then
    raise exception 'ShiftPay owner Auth account not found: ihaiqalmustaqim27@gmail.com';
  end if;

  insert into public.shiftpay_job_admins (user_id)
  values (owner_id)
  on conflict (user_id) do nothing;
end
$$;
