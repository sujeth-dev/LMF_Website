-- Everything here is undone at the end.
begin;
-- Every check raises on failure; psql stops at the first one.
create function pg_temp.denied(stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when insufficient_privilege then return; end;
  raise exception 'should be denied: %', stmt;
end $$;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FAILED: %', label; end if; end $$;
create function pg_temp.lead(req text, phone text, hash text, consent boolean default true) returns text
language sql as $$ select public.submit_lead(p_request_id => req::uuid, p_name => 'Test Person', p_phone => phone,
  p_source => 'form', p_contact_consent => consent, p_client_hash => hash) $$;

select pg_temp.ok((select bool_and(relrowsecurity) from pg_class c join pg_namespace n on n.oid = relnamespace
  where nspname = 'public' and relkind = 'r'), 'RLS is on for every table');

update public.plans set active = false where slug = 'gym-1-month';

set role anon;
select pg_temp.ok((select count(*) from public.plans) = 18, 'anon sees active plans only');
select pg_temp.ok((select count(*) from public.branches) = 2, 'anon reads branches');
select pg_temp.ok((select count(display_name) from public.trainers) = 7, 'anon reads public trainer columns');
select pg_temp.denied('select whatsapp_number from public.trainers');
select pg_temp.denied('select capacity from public.trainers');
select pg_temp.denied('select * from public.leads');
select pg_temp.denied('select * from public.lead_throttle');
select pg_temp.denied($q$insert into public.leads (request_id, name, phone, source, contact_consent_at)
  values (gen_random_uuid(), 'x', '+911111111111', 'form', now())$q$);
select pg_temp.denied('update public.plans set price_inr = 1');
select pg_temp.denied('delete from public.faqs');
select pg_temp.denied($q$insert into public.site_facts values ('x', 'y')$q$);

select pg_temp.ok(pg_temp.lead('11111111-1111-4111-8111-111111111111', '+919000000001', repeat('a', 32)) = 'saved', 'lead saved');
select pg_temp.ok(pg_temp.lead('11111111-1111-4111-8111-111111111111', '+919000000001', repeat('a', 32)) = 'duplicate', 'resend is a duplicate');
do $$ begin
  begin perform pg_temp.lead(gen_random_uuid()::text, '+919000000002', repeat('b', 32), false);
  exception when invalid_parameter_value then return; end;
  raise exception 'FAILED: consent is required';
end $$;
do $$ begin
  begin perform pg_temp.lead(gen_random_uuid()::text, '12345', repeat('b', 32));
  exception when invalid_parameter_value then return; end;
  raise exception 'FAILED: bad phone is rejected';
end $$;
select pg_temp.lead(gen_random_uuid()::text, '+919000000001', repeat('c', 32)) from generate_series(1, 2);
select pg_temp.ok(pg_temp.lead(gen_random_uuid()::text, '+919000000001', repeat('d', 32)) = 'limited', 'fourth lead for one phone is limited');
select pg_temp.lead(gen_random_uuid()::text, '+9190000001' || lpad(n::text, 2, '0'), repeat('e', 32)) from generate_series(1, 10) n;
select pg_temp.ok(pg_temp.lead(gen_random_uuid()::text, '+919000000200', repeat('e', 32)) = 'limited', 'eleventh lead from one address is limited');
reset role;

select pg_temp.ok((select count(*) from public.leads) = 13, 'exact number of leads stored');
select pg_temp.ok((select bool_and(status = 'new' and contact_consent_at is not null) from public.leads), 'leads start new, with consent time');

set role authenticated;
select pg_temp.denied('select * from public.leads');
reset role;

do $$ begin
  begin update public.legal_texts set body = 'changed';
  exception when raise_exception then return; end;
  raise exception 'FAILED: legal texts cannot be edited';
end $$;
select 'all database checks passed' as result;
rollback;
