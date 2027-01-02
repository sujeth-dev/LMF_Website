-- Client, trainer and admin access, the shared figures and the lead lifecycle. All undone at the end.
begin;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FAILED: %', label; end if; end $$;
create function pg_temp.is(got text, want text, label text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception 'FAILED: % gave % instead of %', label, got, want; end if; end $$;
create function pg_temp.denied(stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when insufficient_privilege then return; end;
  raise exception 'FAILED: should be denied: %', stmt;
end $$;
create function pg_temp.nothing(stmt text) returns void language plpgsql as $$
declare n bigint;
begin execute stmt; get diagnostics n = row_count; if n > 0 then raise exception 'FAILED: touched % rows: %', n, stmt; end if; end $$;
create function pg_temp.act(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-b000-0000000000' || who)::text, true) $$;
create function pg_temp.u(who text) returns uuid language sql as $$ select ('00000000-0000-4000-c000-0000000000' || who)::uuid $$;
create function pg_temp.tr(who text) returns uuid language sql as $$ select ('00000000-0000-4000-d000-0000000000' || who)::uuid $$;

-- 01 admin; 11, 12 trainers; 21 to 24 clients. 21 and 22 train with 11, 23 with 12, 24 has nobody.
insert into auth.users (id) select ('00000000-0000-4000-b000-0000000000' || w)::uuid from unnest(array['01','11','12','21','22','23','24']) w;
insert into public.users (id, auth_user_id, name, email, phone, role)
  select pg_temp.u(w), ('00000000-0000-4000-b000-0000000000' || w)::uuid, 'Person ' || w, 'p' || w || '@example.com', '+9190000001' || w, r::public.user_role
  from (values ('01','admin'), ('11','trainer'), ('12','trainer'), ('21','client'), ('22','client'), ('23','client'), ('24','client')) v (w, r);
insert into public.trainers (id, user_id, slug, display_name, title, on_site)
  select pg_temp.tr(w), pg_temp.u(w), 'tt-' || w, 'Trainer ' || w, 'Coach', false from unnest(array['11','12']) w;
insert into public.trainer_settings (trainer_id, whatsapp_number, capacity) values (pg_temp.tr('11'), '+919000000111', 2), (pg_temp.tr('12'), '+919000000112', 5);
create function pg_temp.member(who text, trainer text, a int, b int, bought int default null) returns uuid language plpgsql as $$
declare v_order uuid := gen_random_uuid(); v_m uuid; v_at timestamptz := now() + make_interval(days => coalesce(bought, a)); begin
  insert into public.checkout_orders (id, request_id, status, plan_id, user_id, name, email, phone, list_price_inr, amount_inr, provider, provider_order_id, created_at, paid_at)
    select v_order, gen_random_uuid(), 'paid', (select id from public.plans where slug = 'lean-fit-3-month'), id, name, email, phone, 3333, 3333, 'dummy', v_order::text, v_at, v_at from public.users where id = pg_temp.u(who);
  insert into public.memberships (client_id, plan_id, order_id, trainer_id, starts_on, ends_on, created_at)
    values (pg_temp.u(who), (select id from public.plans where slug = 'lean-fit-3-month'), v_order,
      case when trainer is not null then pg_temp.tr(trainer) end, private.today() + a, private.today() + b, v_at) returning id into v_m;
  insert into public.payments (order_id, client_id, membership_id, amount_inr, status, provider, provider_payment_id, paid_at, created_at)
    values (v_order, pg_temp.u(who), v_m, 3333, 'paid', 'dummy', v_order::text, v_at, v_at);
  return v_m;
end $$;
select pg_temp.member('21', '11', -60, 7), pg_temp.member('22', '11', -60, 8), pg_temp.member('23', '12', -60, 0), pg_temp.member('24', null, 0, 90);
insert into public.client_profiles (user_id, age, gender, height_cm, weight_kg, goal, experience, injuries, health_consent_at, health_consent_version, training_place, equipment, preferred_time)
  select pg_temp.u(w), 30, 'female', 165, 80, 'Lose fat', 'new', 'None', now(), 'v1', 'gym', 'Full gym', 'morning' from unnest(array['21','22','23','24']) w;
insert into public.check_ins (client_id, week_start, weight_kg, entered_by) values
  (pg_temp.u('21'), private.week_of(private.today()) - 14, 79, 'client'), (pg_temp.u('21'), private.week_of(private.today()) - 21, 79.5, 'client'),
  (pg_temp.u('21'), private.week_of(private.today()) - 28, 80, 'client'), (pg_temp.u('23'), private.week_of(private.today()) - 7, 70, 'client');
insert into public.workout_plans (client_id, trainer_id, type, content) values (pg_temp.u('21'), pg_temp.tr('11'), 'workout', 'Mon: squat'), (pg_temp.u('23'), pg_temp.tr('12'), 'diet', 'Eat');
insert into public.workout_logs (client_id, week_start, day, title) select pg_temp.u(c), private.week_of(private.today()) - 7, 0, 'Squat' from unnest(array['21', '23']) c;
insert into storage.objects (bucket_id, name) values ('client-files', pg_temp.u('21') || '/check-ins/a.jpg'), ('client-files', pg_temp.u('21') || '/plans/a.pdf'), ('client-files', pg_temp.u('23') || '/check-ins/b.jpg');

select pg_temp.ok((select count(*) from public.pending_actions where type = 'signup') = 1, 'a plan without a trainer asks for a check');

-- Every private table, as each role: how many rows it may read.
create temp table want (tbl text, visitor int, client int, trainer int, admin int);
insert into want values ('users', -1, 1, 3, 7), ('client_profiles', -1, 1, 2, 4), ('memberships', -1, 1, 2, 4), ('payments', -1, 1, 0, 4),
  ('payment_list', -1, 0, 0, 4), ('checkout_orders', -1, 0, 0, 4), ('waiver_acceptances', -1, 0, 0, 0), ('workout_plans', -1, 1, 1, 2), ('workout_logs', -1, 1, 1, 2),
  ('check_ins', -1, 3, 3, 4), ('pending_actions', -1, 0, 0, 1), ('payment_links', -1, 0, 0, 0), ('membership_pauses', -1, 0, 0, 0),
  ('trainer_settings', -1, 1, 1, 2), ('client_overview', -1, 1, 2, 4), ('discount_codes', -1, 0, 0, 0), ('leads', -1, 0, 0, 0), ('payment_events', -1, -1, -1, -1);
grant select on want to public;
create function pg_temp.matrix(col text) returns void language plpgsql as $$
declare w record; n bigint; begin
  for w in execute format('select tbl, %I as n from want', col) loop
    begin execute 'select count(*) from public.' || w.tbl into n; exception when insufficient_privilege then n := -1; end;
    if n <> w.n then raise exception 'FAILED: % reads % rows of % instead of %', col, n, w.tbl, w.n; end if;
  end loop;
end $$;
set role anon; select pg_temp.matrix('visitor'); select pg_temp.denied('select * from storage.objects');
set role authenticated;
select pg_temp.act('21'); select pg_temp.matrix('client');
select pg_temp.act('11'); select pg_temp.matrix('trainer');
select pg_temp.act('01'); select pg_temp.matrix('admin');

-- What each role may not change. Rows out of reach are untouched, columns out of reach are refused.
create function pg_temp.locked() returns void language plpgsql as $$ begin
  perform pg_temp.denied('insert into public.users (name, email, role) values (''x'', ''x@y.z'', ''client'')');
  perform pg_temp.nothing('update public.users set active = false');
  perform pg_temp.nothing('update public.memberships set ends_on = ends_on + 1');
  perform pg_temp.nothing('update public.plans set price_inr = 1');
  perform pg_temp.nothing('update public.discount_codes set active = false');
  perform pg_temp.nothing('update public.trainer_settings set capacity = 1');
  perform pg_temp.nothing('update public.trainers set active = false');
  perform pg_temp.nothing('update public.pending_actions set status = ''approved''');
  perform pg_temp.nothing('update public.leads set status = ''joined''');
  perform pg_temp.denied('update public.payments set status = ''refunded''');
  perform pg_temp.denied('insert into public.payment_links (client_id, plan_id) select pg_temp.u(''21''), id from public.plans limit 1');
  perform pg_temp.denied('insert into public.membership_pauses (client_id, starts_on, ends_on) values (pg_temp.u(''21''), private.today(), private.today())');
  perform pg_temp.denied('select public.' || x) from unnest(array['admin_numbers()', 'admin_report(''2026-01-01'', ''2026-02-01'')', 'admin_pause(pg_temp.u(''21''), 5)',
    'admin_resume(pg_temp.u(''21''))', 'admin_extend(pg_temp.u(''21''), 5)', 'admin_end_plan(pg_temp.u(''21''))', 'admin_set_active(pg_temp.u(''21''), false)',
    'admin_assign_trainer(pg_temp.u(''21''), null)', 'admin_add_trainer(''x'', ''x@y.z'', ''+911111111111'', ''x'', 1)',
    'admin_convert_lead(gen_random_uuid(), ''x'', ''x@y.z'', ''+911111111111'')', 'admin_decide(gen_random_uuid(), true)']) x;
end $$;
select pg_temp.act('21'); select pg_temp.locked(); select pg_temp.act('11'); select pg_temp.locked();

-- Client.
select pg_temp.act('21');
select pg_temp.is((select string_agg(name, ',' order by name) from storage.objects), pg_temp.u('21') || '/check-ins/a.jpg,' || pg_temp.u('21') || '/plans/a.pdf', 'client reads own files');
insert into public.check_ins (client_id, week_start, weight_kg, entered_by) values (pg_temp.u('21'), private.week_of(private.today()), 77.5, 'client');
select pg_temp.denied(format('insert into public.check_ins (client_id, week_start, weight_kg, entered_by) values (%L, %L, 70, %L)', c, w, b))
  from (values (pg_temp.u('23'), private.week_of(private.today()), 'client'), (pg_temp.u('21'), private.week_of(private.today()) - 7, 'client'), (pg_temp.u('21'), private.week_of(private.today()) - 7, 'trainer')) v (c, w, b);
select pg_temp.nothing('update public.check_ins set reviewed_at = now()');
select pg_temp.denied('update public.check_ins set weight_kg = 60');
insert into public.workout_logs (client_id, week_start, day, title, lifts) values (pg_temp.u('21'), private.week_of(private.today()), 6, 'Squat', '{"Back squat": 62.5}');
select pg_temp.denied(format('insert into public.workout_logs (client_id, week_start, day, title) values (%L, %L, 1, ''x'')', c, d))
  from (values (pg_temp.u('23'), private.week_of(private.today())), (pg_temp.u('21'), private.week_of(private.today()) + 7), (pg_temp.u('21'), private.week_of(private.today()) - 7)) v (c, d);
select pg_temp.denied(format('insert into public.workout_logs (client_id, week_start, day, title, done_on) values (%L, %L, 1, ''x'', ''2026-01-01'')', pg_temp.u('21'), private.week_of(private.today())));
select pg_temp.denied('update public.workout_logs set day = 2');
do $$ declare bad jsonb; begin
  foreach bad in array array['{"a": "60"}', '{"a": 501}', '{"a": 0}', '[1]', '{"a": {"b": 1}}']::jsonb[] loop
    begin
      insert into public.workout_logs (client_id, week_start, day, title, lifts) values (pg_temp.u('21'), private.week_of(private.today()), 2, 'x', bad);
      raise exception 'accepted %', bad;
    exception when check_violation then null; end;
  end loop;
end $$;
delete from public.workout_logs;
select pg_temp.ok((select array_agg(week_start) = array[private.week_of(private.today()) - 7] from public.workout_logs), 'only this week can be undone');
insert into public.workout_logs (client_id, week_start, day, title) values (pg_temp.u('21'), private.week_of(private.today()), 0, 'Squat');
select pg_temp.denied(format('insert into public.workout_plans (client_id, type, content) values (%L, ''diet'', ''x'')', pg_temp.u('21')));
insert into storage.objects (bucket_id, name) values ('client-files', pg_temp.u('21') || '/check-ins/n.jpg');
select pg_temp.denied(format('insert into storage.objects (bucket_id, name) values (''client-files'', %L)', n)) from unnest(array[pg_temp.u('21') || '/plans/x.pdf', pg_temp.u('23') || '/check-ins/x.jpg']) n;
select pg_temp.nothing('delete from storage.objects');
insert into public.pending_actions (type, client_id, pause_days, reason) values ('pause', pg_temp.u('21'), 10, 'Travel');
insert into public.pending_actions (type, client_id, payment_id) select 'refund', client_id, id from public.payments;
select pg_temp.denied(format('insert into public.pending_actions (type, client_id, pause_days) values (''pause'', %L, 5)', pg_temp.u('23')));
select pg_temp.denied(format('insert into public.pending_actions (type, client_id) values (''signup'', %L)', pg_temp.u('21')));
select pg_temp.ok((select weight_lost = 2.5 and days_left = 7 and status = 'active' and trainer_name = 'Trainer 11' from public.client_overview), 'client figures');

-- Trainer: own clients only.
select pg_temp.act('11');
select pg_temp.ok((select count(*) from storage.objects) = 3 and not exists (select 1 from storage.objects where name like pg_temp.u('23') || '%'), 'trainer reads own clients'' files');
select pg_temp.denied('update public.check_ins set trainer_note = ''x''');
select public.review_check_in(id, 'call', ' Knee pain ') from public.check_ins where client_id = pg_temp.u('21') and week_start = private.week_of(private.today());
select public.review_check_in(id, 'on_track', '') from public.check_ins where client_id = pg_temp.u('21') and week_start = private.week_of(private.today());
select pg_temp.ok((select count(*) = 1 and bool_and(result = 'on_track' and note is null) from public.check_in_reviews), 'a review can be corrected');
do $$ begin perform public.review_check_in(gen_random_uuid(), 'call', null); raise 'allowed'; exception when no_data_found then null; end $$;
insert into public.trainer_done (client_id, task) values (pg_temp.u('21'), 'call:x');
select pg_temp.denied(format('insert into public.trainer_done (client_id, task) values (%L, ''call:x'')', pg_temp.u('23')));
insert into public.check_ins (client_id, week_start, weight_kg, entered_by) values (pg_temp.u('22'), private.week_of(private.today()) - 7, 75, 'trainer');
select pg_temp.denied(format('insert into public.check_ins (client_id, week_start, weight_kg, entered_by) values (%L, %L, 70, ''trainer'')', c, private.week_of(private.today()) - d)) from (values (pg_temp.u('23'), 14), (pg_temp.u('22'), 35)) v (c, d);
select pg_temp.nothing(format('update public.check_ins set reviewed_at = now() where client_id = %L', pg_temp.u('23')));
select pg_temp.denied(format('insert into public.workout_plans (client_id, trainer_id, type, content) values (%L, %L, ''workout'', ''x'')', pg_temp.u('23'), pg_temp.tr('11')));
update public.workout_plans set content = 'Mon: deadlift', updated_at = now() where client_id = pg_temp.u('21');
insert into storage.objects (bucket_id, name) values ('client-files', pg_temp.u('22') || '/plans/d.pdf');
select pg_temp.denied(format('insert into storage.objects (bucket_id, name) values (''client-files'', %L)', pg_temp.u('23') || '/plans/x.pdf'));
select pg_temp.ok((select count(*) from public.trainers where slug like 'tt-%') = 1, 'no other portal trainers');
-- The figures: 7 days left counts as ending, 8 does not; four full weeks are due.
select pg_temp.is((public.portal_numbers() - 'renewals_month')::text, '{"active": 2, "ending": 1, "missed": 1, "clients": 2, "to_review": 4, "weeks_due": 8, "no_trainer": 0, "weeks_done": 4}'::jsonb::text, 'trainer numbers');
select pg_temp.ok((select weeks_done = 3 and weeks_due = 4 and missed_last from public.client_overview where id = pg_temp.u('21')), 'three of four weeks');

select pg_temp.ok((select count(*) from public.workout_logs) = 2, 'trainer reads own clients'' workouts');
select pg_temp.nothing('delete from public.workout_logs');
select pg_temp.denied(format('insert into public.workout_logs (client_id, week_start, day, title) values (%L, %L, 0, ''x'')', pg_temp.u('22'), private.week_of(private.today())));

-- Admin.
select pg_temp.act('01');
select pg_temp.is((select string_agg(name, ',') from storage.objects where name like '%/check-ins/%'), null, 'admin does not see progress photos');
select pg_temp.denied('update public.users set role = ''admin''');
select pg_temp.denied('insert into public.users (name, email, role) values (''x'', ''x@y.z'', ''admin'')');
select pg_temp.denied('update public.payments set status = ''refunded''');
select pg_temp.ok((public.admin_numbers() ->> 'ending')::int = 2 and (public.admin_numbers() ->> 'no_trainer')::int = 1 and (public.admin_numbers() ->> 'active')::int = 4, 'admin numbers');
select pg_temp.is(public.admin_assign_trainer(pg_temp.u('24'), pg_temp.tr('11')), 'full', 'a full trainer');
select pg_temp.is(public.admin_assign_trainer(pg_temp.u('24'), pg_temp.tr('12')), 'ok', 'assign');
select pg_temp.ok(not exists (select 1 from public.pending_actions where type = 'signup' and status = 'pending'), 'assigning settles the sign-up');
-- Pause: the plan moves by the same days and the client is paused, then resumes.
select pg_temp.is(public.admin_decide((select id from public.pending_actions where type = 'pause'), true), 'ok', 'approve pause');
select pg_temp.is(public.admin_decide((select id from public.pending_actions where type = 'pause'), true), 'done', 'decided once');
select pg_temp.ok((select status = 'paused' and days_left = 17 and paused_until = private.today() + 9 from public.client_overview where id = pg_temp.u('21')), 'paused');
select pg_temp.is(public.admin_pause(pg_temp.u('21'), 5), 'already', 'one pause at a time');
select pg_temp.is(public.admin_resume(pg_temp.u('21')), 'ok', 'resume');
select pg_temp.ok((select status = 'active' and days_left = 7 from public.client_overview where id = pg_temp.u('21')), 'back to the same date');
select pg_temp.is(public.admin_extend(pg_temp.u('21'), 3), 'ok', 'extend');
select pg_temp.ok((select days_left = 10 from public.client_overview where id = pg_temp.u('21')), 'extended');
select pg_temp.is(public.admin_decide((select id from public.pending_actions where type = 'refund'), true), 'not_refunded', 'refund needs the payment company');
-- Reports: four sales, one refunded.
reset role; update public.payments set status = 'refunded' where client_id = pg_temp.u('22'); set role authenticated;
select pg_temp.ok((r ->> 'revenue')::int = 9999 and (r ->> 'refunded')::int = 3333 and (r ->> 'new_clients')::int = 4 and (r ->> 'renewals')::int = 0
  and jsonb_array_length(r -> 'months') = 12 and jsonb_array_length(r -> 'trainers') = 2, 'report') from (select public.admin_report(private.today() - 70, private.today()) r) x;
select pg_temp.ok((public.admin_report(private.today() - 70, private.today(), pg_temp.tr('11')) ->> 'revenue')::int = 3333, 'report by trainer');
select pg_temp.ok((public.admin_report(private.today() - 59, private.today()) ->> 'new_clients')::int = 1, 'report starts on its first day');
-- Deactivating: the plan ends, access goes, and the old trainer no longer sees the client.
select pg_temp.is(public.admin_set_active(pg_temp.u('22'), false), 'ok', 'deactivate');
select pg_temp.act('22'); select pg_temp.ok((select count(*) from public.memberships) = 0 and (select count(*) from public.workout_plans) = 0, 'deactivated client reads nothing');
select pg_temp.act('11'); select pg_temp.ok((select count(*) from public.client_overview) = 1, 'trainer list follows');
select pg_temp.act('01');
select pg_temp.ok((public.admin_report(private.today(), private.today()) ->> 'cancellations')::int = 1, 'counted as cancelled');
select pg_temp.is(public.admin_assign_trainer(pg_temp.u('21'), pg_temp.tr('12')), 'ok', 'change trainer');
select pg_temp.act('11'); select pg_temp.ok((select count(*) from public.client_overview) = 0 and (select count(*) from public.check_ins) = 0 and (select count(*) from storage.objects) = 0, 'previous trainer loses access');
select pg_temp.act('01'); select pg_temp.is(public.admin_set_active(pg_temp.u('12'), false), 'ok', 'remove trainer');
select pg_temp.ok((public.admin_numbers() ->> 'no_trainer')::int = 3, 'clients wait for a new trainer');
select pg_temp.act('12'); select pg_temp.ok((select count(*) from public.client_overview) = 0, 'removed trainer reads nothing');
select pg_temp.act('01');
select pg_temp.is(public.admin_add_trainer('New Coach', 'New@Example.com', '+919000000555', 'Coach', 10), 'ok', 'add trainer');
select pg_temp.is(public.admin_add_trainer('New Coach', 'new@example.com', '+919000000556', 'Coach', 10), 'exists', 'not twice');

-- Reviews and finished work stay between a client's trainer and LMF.
select pg_temp.act('21');
select pg_temp.ok((select count(*) from public.check_ins where reviewed_at is not null) > 0 and (select count(*) from public.check_in_reviews) = 0 and (select count(*) from public.trainer_done) = 0, 'a client sees that it was reviewed, not what was decided');
do $$ begin perform public.review_check_in((select id from public.check_ins limit 1), 'call', null); raise 'allowed'; exception when no_data_found then null; end $$;
select pg_temp.denied('insert into public.check_in_reviews (check_in_id, client_id, result) select id, client_id, ''call'' from public.check_ins limit 1');
select pg_temp.act('12');
select pg_temp.ok((select count(*) from public.check_in_reviews where client_id = pg_temp.u('21')) = 0 and (select count(*) from public.trainer_done) = 0, 'another trainer sees neither');
select pg_temp.act('01');
select pg_temp.ok((select count(*) from public.check_in_reviews) > 0, 'admin reads reviews');

-- Ready-made plans belong to one trainer.
select pg_temp.act('11');
insert into public.plan_templates (type, name, content) values ('workout', 'Mine', 'Mon: Legs');
select pg_temp.ok((select count(*) from public.plan_templates) = 1, 'own ready-made plan');
do $$ begin insert into public.plan_templates (type, name, content) values ('workout', 'Mine', 'Mon: Legs'); raise 'allowed'; exception when unique_violation then null; end $$;
do $$ begin insert into public.plan_templates (trainer_id, type, name, content) values (pg_temp.tr('12'), 'diet', 'Theirs', 'x'); raise 'allowed'; exception when insufficient_privilege then null; end $$;
select pg_temp.act('21');
select pg_temp.ok((select count(*) from public.plan_templates) = 0, 'clients read no ready-made plans');
do $$ begin insert into public.plan_templates (type, name, content) values ('workout', 'Client', 'x'); raise 'allowed'; exception when insufficient_privilege or not_null_violation then null; end $$;
delete from public.plan_templates;
select pg_temp.act('11'); select pg_temp.ok((select count(*) from public.plan_templates) = 1, 'only the owner removes it');
delete from public.plan_templates; select pg_temp.ok((select count(*) from public.plan_templates) = 0, 'removed');
select pg_temp.act('01');

-- Lifecycle: lead, client, lapsed lead on day 15, joined again.
reset role;
insert into public.leads (request_id, name, phone, source, contact_consent_at) values (gen_random_uuid(), 'Walk In', '+919000000777', 'form', now());
set role authenticated;
select pg_temp.is(public.admin_convert_lead((select id from public.leads), 'Walk In', 'walk@example.com', '+919000000777'), 'ok', 'convert');
select pg_temp.ok((select status = 'joined' and client_id is not null from public.leads), 'joined');
select pg_temp.is(public.admin_convert_lead((select id from public.leads), 'Walk In', 'walk@example.com', '+919000000777'), 'done', 'convert once');
reset role;
insert into public.users (id, name, email, phone) values (pg_temp.u('31'), 'Lapsed', 'l@example.com', '+919000000131'), (pg_temp.u('32'), 'Nearly', 'n@example.com', '+919000000132');
select pg_temp.member('31', '11', -100, -15), pg_temp.member('32', '11', -100, -14);
select pg_temp.ok(private.lapse_clients() = 1 and private.lapse_clients() = 0, 'one client lapses, once');
select pg_temp.ok((select status = 'lapsed' and source = 'lapsed' from public.leads where client_id = pg_temp.u('31')), 'back on the board');
update public.leads set status = 'contacted' where client_id = pg_temp.u('31');
select pg_temp.member('31', null, 0, 30);
select pg_temp.ok((select status = 'joined' from public.leads where client_id = pg_temp.u('31')), 'renewing closes the lead');
rollback;
