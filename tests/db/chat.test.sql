-- Chat: limits, privacy of the log, and answers that match the dashboards. All undone at the end.
begin;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FAILED: %', label; end if; end $$;
create function pg_temp.denied(stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when insufficient_privilege then return; end;
  raise exception 'FAILED: should be denied: %', stmt;
end $$;
create function pg_temp.act(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-b000-0000000000' || who)::text, true) $$;
create function pg_temp.u(who text) returns uuid language sql as $$ select ('00000000-0000-4000-c000-0000000000' || who)::uuid $$;
create function pg_temp.tr(who text) returns uuid language sql as $$ select ('00000000-0000-4000-d000-0000000000' || who)::uuid $$;

-- 01 admin; 11, 12 trainers; 21, 22 train with 11; 23 with 12; 24 has no trainer. Two people are called Rahul.
insert into auth.users (id) select ('00000000-0000-4000-b000-0000000000' || w)::uuid from unnest(array['01','11','12','21','22','23','24']) w;
insert into public.users (id, auth_user_id, name, email, phone, role)
  select pg_temp.u(w), ('00000000-0000-4000-b000-0000000000' || w)::uuid, n, 'c' || w || '@example.com', '+9190000002' || w, r::public.user_role
  from (values ('01','Boss','admin'), ('11','Coach One','trainer'), ('12','Coach Two','trainer'), ('21','Rahul Rao','client'), ('22','Rahul Iyer','client'), ('23','Meera Das','client'), ('24','Tara Sen','client')) v (w, n, r);
insert into public.trainers (id, user_id, slug, display_name, title, on_site)
  select pg_temp.tr(w), pg_temp.u(w), 'ct-' || w, 'Trainer ' || w, 'Coach', false from unnest(array['11','12']) w;
insert into public.trainer_settings (trainer_id, whatsapp_number, capacity) values (pg_temp.tr('11'), '+919000000211', 20), (pg_temp.tr('12'), '+919000000212', 5);
insert into public.checkout_orders (id, request_id, status, plan_id, user_id, name, email, phone, list_price_inr, amount_inr, provider, provider_order_id, paid_at)
  select u.id, u.id, case when u.name = 'Tara Sen' then 'pending' else 'paid' end::public.order_status, (select id from public.plans where slug = 'lean-fit-3-month'), u.id, u.name, u.email, u.phone, 3333, 3333, 'dummy', u.id::text, now()
  from public.users u where u.id in (pg_temp.u('21'), pg_temp.u('22'), pg_temp.u('23'), pg_temp.u('24'));
insert into public.memberships (client_id, plan_id, order_id, trainer_id, starts_on, ends_on)
  select o.user_id, o.plan_id, o.id, case o.name when 'Meera Das' then pg_temp.tr('12') when 'Tara Sen' then null else pg_temp.tr('11') end,
    private.today() - 60, private.today() + case o.name when 'Rahul Rao' then 5 else 40 end from public.checkout_orders o where o.id in (pg_temp.u('21'), pg_temp.u('22'), pg_temp.u('23'), pg_temp.u('24'));
insert into public.payments (order_id, client_id, amount_inr, status, provider, provider_payment_id)
  values (pg_temp.u('24'), pg_temp.u('24'), 3333, 'due', 'dummy', 'chat-due'), (pg_temp.u('21'), pg_temp.u('21'), 3333, 'paid', 'dummy', 'chat-paid');
insert into public.client_profiles (user_id, age, gender, height_cm, weight_kg, goal, experience, injuries, health_consent_at, health_consent_version, training_place, equipment, preferred_time)
  select pg_temp.u(w), 30, 'female', 165, 80, 'Lose fat', 'new', 'SECRETKNEE', now(), 'v1', 'gym', 'Full gym', 'morning' from unnest(array['21','22','23','24']) w;
insert into public.check_ins (client_id, week_start, weight_kg, entered_by, note, photo_path, trainer_note)
  select pg_temp.u('21'), private.week_of(private.today()) - 7 * n, 78 + n * 0.5, 'client', 'SECRETNOTE', case n when 3 then pg_temp.u('21') || '/check-ins/a.jpg' end, 'SECRETNOTE' from generate_series(1, 5) n;

-- Visitors can call nothing. Signed-in people cannot touch the log or the server's functions.
set local role anon;
select pg_temp.denied(s) from unnest(array['select public.chat_me()', 'select public.chat_my_plan()', 'select public.chat_clients(''active'')', 'select public.chat_summary()',
  'select public.chat_start(null, null, ''x'', ''x'', false)', 'select * from public.chat_messages']) s;
set local role authenticated;
select pg_temp.act('21');
select pg_temp.denied(s) from unnest(array['select public.chat_start(null, null, ''x'', ''x'', false)', 'select public.chat_finish(null, ''x'', ''{}'', false, false)',
  'insert into public.chat_sessions (role) values (''visitor'')', 'delete from public.chat_messages', 'select private.delete_old_chats()',
  -- Staff answers are refused, not just empty.
  'select public.chat_summary()', 'select public.chat_clients(''active'')', 'select public.chat_client(''Rahul'')', 'select public.chat_trainers()', 'select public.chat_unpaid()']) s;

-- A member: their own figures only, equal to the dashboard's.
select pg_temp.ok(public.chat_me() = jsonb_build_object('id', pg_temp.u('21'), 'role', 'client', 'whatsapp', '+919000000211'), 'who am I');
select pg_temp.ok((public.chat_my_plan() ->> 'days_left')::int = 5 and public.chat_my_plan() ->> 'trainer' = 'Trainer 11' and public.chat_my_plan() #>> '{latest_payments,0,status}' = 'paid', 'my plan');
select pg_temp.ok((select (p ->> 'latest_weight_kg')::numeric = 78.5 and (p ->> 'weight_lost_kg')::numeric = 1.5 and jsonb_array_length(p -> 'check_ins') = 5
  and (p ->> 'weight_lost_kg')::numeric = (select weight_lost from public.client_overview) from public.chat_my_progress() p), 'my progress');
select pg_temp.act('23');
select pg_temp.ok(public.chat_my_progress() -> 'check_ins' = '[]' and (public.chat_my_plan() ->> 'days_left')::int = 40, 'another member sees their own');

-- A trainer: own clients only.
select pg_temp.act('11');
select pg_temp.denied(s) from unnest(array['select public.chat_trainers()', 'select public.chat_unpaid()']) s;
select pg_temp.ok((public.chat_clients('with_plan') ->> 'count')::int = 2, 'own clients');
select pg_temp.ok(public.chat_clients('ending') #>> '{first_15,0,name}' = 'Rahul Rao' and (public.chat_clients('ending') ->> 'count')::int = (public.portal_numbers() ->> 'ending')::int, 'ending');
select pg_temp.ok((public.chat_clients('missed_last_week') ->> 'count')::int = (public.portal_numbers() ->> 'missed')::int, 'missed');
select pg_temp.ok((public.chat_clients('no_photo_2_weeks') ->> 'count')::int = 2 and (public.chat_clients('not_sent_this_week') ->> 'count')::int = 2, 'photos and updates');
select pg_temp.ok((public.chat_client('rahul') ->> 'found')::int = 2 and jsonb_array_length(public.chat_client('rahul') -> 'ask_which') = 2, 'asks which Rahul');
select pg_temp.ok((public.chat_client('Rahul Rao') ->> 'latest_weight_kg')::numeric = 78.5 and jsonb_array_length(public.chat_client('Rahul Rao') -> 'last_4_check_ins') = 4, 'one client');
select pg_temp.ok((public.chat_client('Meera') ->> 'found')::int = 0 and (public.chat_client('%') ->> 'found')::int = 0 and (public.chat_client('Rahul R%') ->> 'found')::int = 0, 'not another trainer''s client, no wildcards');
select pg_temp.ok(not public.chat_summary() ? 'unpaid', 'no money for trainers');

-- The admin: everyone, equal to the overview.
select pg_temp.act('01');
select pg_temp.ok(public.chat_summary() = public.admin_numbers(), 'admin summary');
select pg_temp.ok((public.chat_clients('no_trainer') ->> 'count')::int = (public.admin_numbers() ->> 'no_trainer')::int, 'no trainer');
select pg_temp.ok((public.chat_unpaid() ->> 'total_inr')::int = (public.admin_numbers() ->> 'unpaid_inr')::int and public.chat_unpaid() -> 'first_15' @> '[{"name": "Tara Sen", "status": "pending"}]', 'unpaid');
select pg_temp.ok(public.chat_trainers() @> '[{"trainer": "Trainer 11", "clients": 2, "capacity": 20}]', 'trainers');

-- Nothing for the AI contains contact details, injuries, notes or photos.
select pg_temp.ok(string_agg(t, '') !~ 'SECRET|@example|\+91|check-ins/', 'private details stay out') from (
  select public.chat_client('Rahul Rao')::text union all select public.chat_clients('with_plan')::text union all select public.chat_unpaid()::text union all select public.chat_summary()::text) x (t);
select pg_temp.act('21');
select pg_temp.ok((public.chat_my_plan()::text || public.chat_my_progress()::text) !~ 'SECRET|@example|\+91|check-ins/', 'private details stay out for members');

-- Limits and the log.
set local role service_role;
create function pg_temp.many(who uuid, n int, hash text, keep boolean) returns text language plpgsql as $$
declare s uuid; r jsonb; begin
  for i in 1..n loop
    r := public.chat_start(case when keep then s end, who, hash, 'q' || i, false); s := (r ->> 'session')::uuid;
    if r ? 'limited' then return i || ' ' || (r ->> 'limited'); end if;
    perform public.chat_finish(s, 'a' || i, '{}', false, false);
  end loop;
  return jsonb_array_length(r -> 'history')::text;
end $$;
select pg_temp.ok(pg_temp.many(null, 25, 'h1', true) = '21 session', 'visitor: 20 a chat');
select pg_temp.ok(pg_temp.many(null, 45, 'h2', false) = '41 hour', 'visitor: new chats do not reset the limit');
select pg_temp.ok(pg_temp.many(pg_temp.u('21'), 60, 'h3', false) = '51 day', 'member: 50 a day');
select pg_temp.ok(pg_temp.many(pg_temp.u('11'), 120, 'h3', false) = '101 day', 'trainer: 100 a day');
select pg_temp.ok(pg_temp.many(null, 5, 'h4', true) = '6', 'only the last messages are sent on');
do $$ declare a jsonb; b jsonb; begin
  a := public.chat_start(null, pg_temp.u('22'), 'h5', 'my knee hurts', true);
  perform public.chat_finish((a ->> 'session')::uuid, 'see a person', '{}', true, true);
  b := public.chat_start((a ->> 'session')::uuid, pg_temp.u('22'), 'h5', 'next', false);
  perform pg_temp.ok(b ->> 'session' = a ->> 'session' and b -> 'history' = '[]', 'health questions never come back');
  perform pg_temp.ok(not exists (select 1 from public.chat_messages where content like '%knee%'), 'health words are not kept');
  b := public.chat_start((a ->> 'session')::uuid, pg_temp.u('23'), 'h5', 'let me in', false);
  perform pg_temp.ok(b ->> 'session' <> a ->> 'session' and b -> 'history' = '[]', 'a chat belongs to one person');
  b := public.chat_start((a ->> 'session')::uuid, null, 'h5', 'let me in', false);
  perform pg_temp.ok(b ->> 'session' <> a ->> 'session' and b ->> 'role' = 'visitor', 'not to a visitor either');
end $$;
reset role;
set local role authenticated;
select pg_temp.act('21'); select pg_temp.ok((select count(*) from public.chat_messages) = 0 and (select count(*) from public.chat_sessions) = 0, 'members do not read the log');
select pg_temp.act('11'); select pg_temp.ok((select count(*) from public.chat_messages) = 0, 'trainers do not read the log');
select pg_temp.act('01'); select pg_temp.ok((select count(*) from public.chat_messages) > 100, 'the admin does');
reset role;
update public.chat_sessions set started_at = now() - interval '91 days' where user_id = pg_temp.u('21');
select private.delete_old_chats();
select pg_temp.ok(not exists (select 1 from public.chat_sessions where user_id = pg_temp.u('21')) and exists (select 1 from public.chat_messages), 'gone after 90 days');
rollback;
