-- Checkout, payments, membership dates, login matching and access. All undone at the end.
begin;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FAILED: %', label; end if; end $$;
create function pg_temp.denied(stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when insufficient_privilege then return; end;
  raise exception 'FAILED: should be denied: %', stmt;
end $$;
create function pg_temp.fails(stmt text, state text default 'P0001') returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then
    if sqlstate = state then return; end if; raise exception 'FAILED: % gave % %', stmt, sqlstate, sqlerrm; end;
  raise exception 'FAILED: should fail: %', stmt;
end $$;
create function pg_temp.buy(who text, plan text default 'lean-fit-3-month', code text default null, usr uuid default null,
  accepted boolean default true, waiver text default '2026-12-25', terms text default 'awaiting-lmf', prov text default 'dummy') returns jsonb
language sql as $$ select public.create_checkout_order(gen_random_uuid(), plan, 'Buyer ' || who, who || '@Example.com',
  '+9190000000' || lpad((ascii(who) - 96)::text, 2, '0'), code, accepted, waiver, terms, prov::public.payment_provider, 'hash-' || random(), usr) $$;
create function pg_temp.pay(ord jsonb, kind text default 'paid', amount int default null, ev text default gen_random_uuid()::text, pay text default gen_random_uuid()::text) returns text
language plpgsql as $$ begin
  perform public.set_provider_order((ord ->> 'order_id')::uuid, 'po_' || (ord ->> 'order_id'));
  return public.apply_payment_event('dummy', ev, kind, 'po_' || (ord ->> 'order_id'), pay, coalesce(amount, (ord ->> 'amount')::int));
end $$;
create function pg_temp.login(who uuid, method text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', who, 'amr', json_build_array(json_build_object('method', method)))::text, true) $$;
create function pg_temp.nothing(stmt text) returns void language plpgsql as $$
declare n bigint;
begin execute stmt; get diagnostics n = row_count; if n > 0 then raise exception 'FAILED: touched % rows: %', n, stmt; end if; end $$;
create temp table t (k text primary key, j jsonb, id uuid);
grant all on t to service_role, authenticated;
insert into public.discount_codes (code, percent_off, amount_off_inr, usage_limit, valid_from, valid_to) values
  ('TEN', 10, null, null, null, null), ('ONCE', null, 500, 1, null, null), ('ALL', 100, null, null, null, null),
  ('OLD', 10, null, null, null, private.today() - 1), ('SOON', 10, null, null, private.today() + 1, null),
  ('TODAY', 10, null, null, private.today(), private.today());

set role service_role;
-- Dates follow India, and end on the day before the same date.
select pg_temp.ok(private.today('2026-12-31 18:29:59+00') = '2026-12-31' and private.today('2026-12-31 18:30:00+00') = '2027-01-01', 'midnight in India');
select pg_temp.ok(private.last_day('2027-01-15', 3) = '2027-04-14' and private.last_day('2027-01-31', 1) = '2027-02-27' and private.last_day('2027-12-01', 1) = '2027-12-31', 'plan end dates');
-- Waiver: no order without the current versions.
select pg_temp.ok(pg_temp.buy('a', accepted => false) ->> 'error' = 'waiver', 'refuses without acceptance');
select pg_temp.ok(pg_temp.buy('a', accepted => null) ->> 'error' = 'waiver', 'refuses unknown acceptance');
select pg_temp.ok(pg_temp.buy('a', waiver => '2020-01-01') ->> 'error' = 'waiver', 'refuses an old waiver');
select pg_temp.ok(pg_temp.buy('a', terms => null) ->> 'error' = 'waiver', 'refuses missing terms');
select pg_temp.ok(pg_temp.buy('a', prov => 'razorpay') ->> 'error' = 'waiver', 'placeholder terms never count for a real provider');
select pg_temp.ok(public.quote_checkout('lean-fit-3-month', null, null, 'razorpay_test', 'rz') ->> 'amount' = '3333', 'Razorpay test mode sells like a test');
select pg_temp.ok((select count(*) from public.checkout_orders) = 0, 'refused orders leave nothing');
-- Price and discounts.
select pg_temp.ok(pg_temp.buy('a', 'gym-3-month') ->> 'error' = 'plan', 'gym plans are not sold online');
select pg_temp.ok((pg_temp.buy('b', code => ' ten ') ->> 'amount')::int = 3000, 'ten percent off');
select pg_temp.ok((pg_temp.buy('b', code => 'ALL') ->> 'amount')::int = 1, 'one rupee stays');
select pg_temp.ok((pg_temp.buy('b', code => 'TODAY') ->> 'amount')::int = 3000, 'code valid on its only day');
select pg_temp.ok(pg_temp.buy('b', code => c) ->> 'error' = 'code', 'refuses ' || c) from unnest(array['OLD', 'SOON', 'NOPE', '%']) c;
select pg_temp.ok((pg_temp.buy('b', code => 'ONCE') ->> 'amount')::int = 2833, 'first use');
select pg_temp.ok(pg_temp.buy('c', code => 'ONCE') ->> 'error' = 'code', 'limit reached');
select pg_temp.ok((pg_temp.buy('b', code => 'ONCE') ->> 'amount')::int = 2833, 'same buyer may try again');
select pg_temp.ok(public.quote_checkout('lean-fit-3-month', 'TEN', null, 'dummy', 'q') = '{"list":3333,"discount":333,"amount":3000}', 'quote');
select public.quote_checkout('lean-fit-3-month', 'X', null, 'dummy', 'q') from generate_series(1, 29);
select pg_temp.ok(public.quote_checkout('lean-fit-3-month', 'TEN', null, 'dummy', 'q') ->> 'error' = 'limited', 'code guessing is limited');

-- Payment outcomes.
insert into t (k, j) values ('a', pg_temp.buy('a'));
select pg_temp.ok(pg_temp.pay(j, 'failed') = 'applied' and pg_temp.pay(j, 'pending') = 'applied', 'failed then pending') from t where k = 'a';
select pg_temp.ok(pg_temp.pay(j, 'paid', 1) = 'amount_mismatch', 'wrong amount') from t where k = 'a';
select pg_temp.ok((select count(*) from public.memberships) = 0 and (select count(*) from public.users) = 0, 'nothing activated yet');
select pg_temp.ok(pg_temp.pay(j, 'paid', null, 'ev1', 'pay1') = 'applied', 'paid') from t where k = 'a';
select pg_temp.ok(pg_temp.pay(j, 'paid', null, 'ev1', 'pay1') = 'duplicate', 'same event again') from t where k = 'a';
select pg_temp.ok(pg_temp.pay(j, 'paid', null, 'ev2', 'pay1') = 'ignored', 'same payment, new event') from t where k = 'a';
select pg_temp.ok(pg_temp.pay(j, 'failed', null, 'ev3', 'pay1') = 'ignored', 'late failure changes nothing') from t where k = 'a';
select pg_temp.ok(pg_temp.pay(j, 'paid', null, 'ev4', 'pay2') = 'already_paid', 'second payment kept for refund') from t where k = 'a';
select pg_temp.ok((select count(*) from public.memberships) = 1 and (select count(*) from public.users) = 1, 'one client, one membership');
select pg_temp.ok((select starts_on = private.today() and ends_on = (private.today() + interval '3 months')::date - 1 from public.memberships), 'dates');
select pg_temp.ok((select status = 'paid' and kind = 'new' from public.checkout_orders where id = (select (j ->> 'order_id')::uuid from t where k = 'a')), 'order paid');
select pg_temp.ok((select payment_id is not null and user_id is null from public.waiver_acceptances where order_id = (select (j ->> 'order_id')::uuid from t where k = 'a')), 'acceptance linked to payment, not yet to a login');
select pg_temp.fails($q$select public.apply_payment_event('dummy', 'x', 'paid', 'po_unknown', 'p', 1)$q$, 'P0002');
-- Buying again: same plan renews, another plan upgrades, both follow on.
select pg_temp.pay(pg_temp.buy('a'));
select pg_temp.pay(pg_temp.buy('a', 'bear-build-6-month'));
select pg_temp.ok((select count(*) from public.users) = 1, 'same details, same client');
select pg_temp.ok((select array_agg(kind order by paid_at, created_at) from public.checkout_orders where status = 'paid') @> '{new,renewal,upgrade}', 'kinds');
select pg_temp.ok((select bool_and(prev is null or starts_on = prev + 1) from (select starts_on, lag(ends_on) over (order by starts_on) prev from public.memberships) m), 'no gap or overlap');
select pg_temp.ok(pg_temp.pay(j, 'refunded', null, 'ev5', 'pay2') = 'applied', 'refund') from t where k = 'a';
-- Append-only, for the server and the owner.
select pg_temp.fails('update public.waiver_acceptances set accepted_at = now() + interval ''1 day''');
select pg_temp.fails('update public.waiver_acceptances set payment_id = null where payment_id is not null');
select pg_temp.denied('delete from public.waiver_acceptances');
select pg_temp.denied('select * from public.leads');
reset role;
select pg_temp.fails('delete from public.waiver_acceptances');
select pg_temp.fails('truncate public.waiver_acceptances cascade');
select pg_temp.fails('update public.waiver_acceptances set name = ''x''');

-- Logins. g1 has a's email on Google; p1 has a's phone; x is a stranger.
insert into auth.users (id, email, phone, phone_confirmed_at) values
  ('00000000-0000-4000-a000-000000000001', 'a@example.com', null, null),
  ('00000000-0000-4000-a000-000000000002', null, '919000000001', now()),
  ('00000000-0000-4000-a000-000000000003', 'a@example.com', '919000000004', null),
  ('00000000-0000-4000-a000-000000000004', 'd@example.com', '919000000005', now());
insert into auth.identities values
  ('00000000-0000-4000-a000-000000000001', 'google', '{"email": "A@example.com", "email_verified": true}'),
  ('00000000-0000-4000-a000-000000000003', 'google', '{"email": "a@example.com", "email_verified": false}');
set role service_role; select pg_temp.pay(pg_temp.buy('e')); set role authenticated;
select pg_temp.login('00000000-0000-4000-a000-000000000003', 'oauth');
select pg_temp.ok(public.claim_account() ->> 'status' = 'none', 'unproved email or phone claims nothing');
select pg_temp.login('00000000-0000-4000-a000-000000000004', 'password');
select pg_temp.ok(public.claim_account() ->> 'status' = 'none', 'password sign-up claims nothing');
select pg_temp.login('00000000-0000-4000-a000-000000000001', 'oauth');
select pg_temp.ok((select count(*) from public.users) = 0, 'nothing visible before the claim');
select pg_temp.ok(public.claim_account() = '{"status":"linked","role":"client"}', 'google claims by email');
select pg_temp.ok(public.claim_account() ->> 'status' = 'linked', 'claim again is harmless');
select pg_temp.ok((select count(*) from public.users) = 1 and (select count(*) from public.memberships) = 3, 'reads own rows only');
select pg_temp.ok((select count(*) from public.payments) = 6, 'reads own payments only');
insert into t (k, id) select 'client-a', id from public.users;
-- What a member may not do.
select pg_temp.denied('update public.users set role = ''admin''');
select pg_temp.denied('insert into public.users (name, email, role) values (''x'', ''x@y.z'', ''admin'')');
select pg_temp.nothing('update public.memberships set ends_on = ends_on + 30');
select pg_temp.denied('update public.payments set status = ''paid''');
select pg_temp.denied('select * from public.payment_events');
select pg_temp.nothing('select * from public.' || x) from unnest(array['checkout_orders', 'waiver_acceptances', 'discount_codes', 'leads', 'payment_list']) x;
select pg_temp.denied('select private.client_for_order(null)');
select pg_temp.denied('select public.' || x) from unnest(array[
  $q$apply_payment_event('dummy', 'z', 'paid', 'z', 'z', 1)$q$, $q$may_send_code('+919000000001', 'h')$q$,
  $q$create_checkout_order(gen_random_uuid(), 'x', 'x', 'x', 'x', 'x', true, 'x', 'x', 'dummy', 'x')$q$,
  $q$quote_checkout('x', 'x', 'x', 'dummy', 'x')$q$, $q$set_provider_order(gen_random_uuid(), 'x')$q$]) x;
-- Profile.
select pg_temp.fails($q$select public.save_client_profile(30::smallint, 'female', 165, 60, 'Lose fat', 'new', 'None', 'gym', 'Full gym', 'morning', false, 'v1')$q$, '22023');
select pg_temp.fails($q$select public.save_client_profile(17::smallint, 'female', 165, 60, 'Lose fat', 'new', 'None', 'gym', 'Full gym', 'morning', true, 'v1')$q$, '23514');
select public.save_client_profile(30::smallint, 'female', 165, 60, 'Lose fat', 'new', 'None', 'gym', 'Full gym', 'morning', true, 'v1');
select pg_temp.ok((select profile_complete from public.client_profiles), 'profile saved');
-- The other contact detail cannot open a claimed account.
select pg_temp.login('00000000-0000-4000-a000-000000000002', 'otp');
select pg_temp.ok(public.claim_account() ->> 'status' = 'other_login', 'claimed account stays with its first login');
select pg_temp.ok((select count(*) from public.client_profiles) = 0 and (select count(*) from public.payments) = 0, 'and shows nothing');
select pg_temp.denied(format('insert into public.client_profiles select %L, 30, ''male'', 170, 70, ''x'', ''new'', ''x'', now(), ''v'', ''gym'', ''x'', ''morning''', (select id from t where k = 'client-a')));
-- Phone claim, for buyer e.
select pg_temp.login('00000000-0000-4000-a000-000000000004', 'otp');
select pg_temp.ok(public.claim_account() ->> 'status' = 'linked', 'phone claims by number');
reset role;
select pg_temp.ok((select count(*) from public.waiver_acceptances where user_id is not null) = 4, 'acceptances now name the member');
-- Same proved email with a new phone number joins the existing client.
set role service_role;
insert into t (k, j) values ('again', public.create_checkout_order(gen_random_uuid(), 'lean-fit-1-month', 'Buyer a', 'a@example.com', '+919111111111', null, true, '2026-12-25', 'awaiting-lmf', 'dummy', 'h'));
select pg_temp.pay(j) from t where k = 'again';
select pg_temp.ok((select client_id from public.memberships where order_id = (select (j ->> 'order_id')::uuid from t where k = 'again')) = (select id from t where k = 'client-a'), 'joins by proved email');
-- Two people sharing a phone: never guess.
select pg_temp.pay(public.create_checkout_order(gen_random_uuid(), 'lean-fit-1-month', 'One', w || '@x.com', '+919222222222', null, true, '2026-12-25', 'awaiting-lmf', 'dummy', 'h')) from unnest(array['one', 'two']) w;
insert into public.users (name, email, role) values ('Boss', 'one@x.com', 'admin');
reset role;
insert into auth.users (id, phone, phone_confirmed_at) values ('00000000-0000-4000-a000-000000000005', '919222222222', now());
insert into auth.users (id, email) values ('00000000-0000-4000-a000-000000000006', 'one@x.com');
insert into auth.identities values ('00000000-0000-4000-a000-000000000006', 'google', '{"email": "one@x.com", "email_verified": true}');
set role authenticated;
select pg_temp.login('00000000-0000-4000-a000-000000000005', 'otp');
select pg_temp.ok(public.claim_account() ->> 'status' = 'multiple', 'shared phone is not guessed');
select pg_temp.login('00000000-0000-4000-a000-000000000006', 'oauth');
select pg_temp.ok(public.claim_account() ->> 'role' = 'admin', 'staff account comes first');
-- Codes by email. The other login of each pair differs in one thing only.
set role service_role; select pg_temp.pay(pg_temp.buy('m')); select pg_temp.pay(pg_temp.buy('n')); reset role;
insert into auth.users (id, email, email_confirmed_at, phone, phone_confirmed_at) values
  ('00000000-0000-4000-a000-000000000007', 'M@example.com', now(), null, null),
  ('00000000-0000-4000-a000-000000000008', 'n@example.com', null, null, null),
  ('00000000-0000-4000-a000-000000000009', 'n@example.com', now(), '919333333333', now());
set role authenticated;
select pg_temp.login('00000000-0000-4000-a000-000000000008', 'otp');
select pg_temp.ok(public.claim_account() ->> 'status' = 'none', 'an unconfirmed email claims nothing');
select pg_temp.login('00000000-0000-4000-a000-000000000009', 'otp');
select pg_temp.ok(public.claim_account() ->> 'status' = 'none', 'a phone code does not prove an email');
select pg_temp.login('00000000-0000-4000-a000-000000000007', 'password');
select pg_temp.ok(public.claim_account() ->> 'status' = 'none', 'a password claims nothing by email');
select pg_temp.login('00000000-0000-4000-a000-000000000007', 'magiclink');
select pg_temp.ok(public.claim_account() = '{"status":"linked","role":"client"}', 'an emailed link claims by email');
select pg_temp.ok((select count(*) from public.users) = 1 and (select count(*) from public.payments) > 0, 'and reads the account');
select pg_temp.login('00000000-0000-4000-a000-000000000007', 'password');
select pg_temp.ok((select count(*) from public.users) = 0 and (select count(*) from public.payments) = 0, 'a password on the same login reads nothing');
select pg_temp.ok(public.claim_account() ->> 'status' = 'none', 'nor does it claim');
select pg_temp.login('00000000-0000-4000-a000-000000000006', 'password');
select pg_temp.ok(not private.is_admin() and private.my_user_id() is null and (select count(*) from public.users) = 0, 'not even for an admin');
select pg_temp.denied($q$select public.may_try_code('x')$q$);
set role service_role;
select pg_temp.ok(public.may_send_code('m@example.com', 'h9') and not public.may_send_code('nobody@example.com', 'h9'), 'codes go to accounts only');
select pg_temp.pay(pg_temp.buy('o')); reset role;
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-4000-a000-000000000010', 'o@example.com', now());
set role authenticated;
select pg_temp.login('00000000-0000-4000-a000-000000000010', 'otp');
select pg_temp.ok(public.claim_account() = '{"status":"linked","role":"client"}', 'an emailed code claims by email');
set role service_role;
select pg_temp.ok((select array_agg(public.may_try_code('m@example.com')) from generate_series(1, 11)) = array_append(array_fill(true, array[10]), false), 'ten guesses an hour');
-- Visitors.
set role anon;
select pg_temp.denied('select * from public.' || x) from unnest(array['users', 'client_profiles', 'memberships', 'payments', 'checkout_orders']) x;
select pg_temp.denied('select public.claim_account()');
reset role;
-- Test payments off: nothing about them works.
update private.settings set allow_test_payments = false;
set role service_role;
select pg_temp.fails($q$select pg_temp.buy('a')$q$, '42501');
select pg_temp.fails($q$select public.apply_payment_event('dummy', 'x', 'paid', 'x', 'x', 1)$q$, '42501');
rollback;
