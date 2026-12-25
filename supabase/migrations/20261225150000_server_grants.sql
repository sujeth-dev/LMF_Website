-- The server key gets only what checkout, payments and login need. Supabase
-- projects differ on whether it gets table access by default, so nothing is assumed.
revoke all on all tables in schema public from service_role;
grant select on public.plans, public.legal_texts, public.client_profiles to service_role;
-- Update is needed to lock a code while its uses are counted.
grant select, update on public.discount_codes to service_role;
grant select, insert, update on public.users, public.checkout_orders, public.memberships, public.payments,
  public.payment_events, public.waiver_acceptances to service_role;
grant select, insert, update, delete on public.lead_throttle to service_role;
