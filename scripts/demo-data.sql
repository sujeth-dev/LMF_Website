-- Made-up people for looking at the portals on staging. Refuses to run where test
-- payments are off, so it cannot reach a live database. Safe to run again.
-- Log in as +1 202 555 0101 (admin), 0102 (trainer) or 0103 (member), added in
-- Supabase as test numbers. That range is reserved for made-up numbers.
do $$
declare
  v_admin uuid; v_coach uuid; v_trainer uuid; v_plan public.plans; v_client uuid; v_order uuid; v_member uuid; v_at timestamptz; w integer; n integer := 0;
  c record;
begin
  if not (select allow_test_payments from private.settings) then raise exception 'demo data is for staging only'; end if;
  if exists (select 1 from public.users where email = 'admin@demo.example') then return; end if;

  insert into public.users (name, email, phone, role) values ('Demo Admin', 'admin@demo.example', '+12025550101', 'admin') returning id into v_admin;
  insert into public.users (name, email, phone, role) values ('Demo Trainer', 'trainer@demo.example', '+12025550102', 'trainer') returning id into v_coach;
  insert into public.trainers (user_id, slug, display_name, title, on_site) values (v_coach, 'demo-trainer', 'Demo Trainer', 'Sample trainer', false) returning id into v_trainer;
  insert into public.trainer_settings (trainer_id, whatsapp_number, capacity) values (v_trainer, '+12025550102', 8);

  -- name, plan, bought days ago, ends in days, start weight, change a week, has a trainer, checks in every
  for c in select * from (values
    ('Demo Member', 'lean-fit-3-month', 60, 31, 74.0, -0.6, true, 1), ('Sample Asha', 'bear-build-6-month', 120, 62, 58.0, 0.3, true, 1),
    ('Sample Bala', 'lean-fit-3-month', 86, 5, 91.5, -0.9, true, 2), ('Sample Chitra', 'model-fit-3-month', 40, 51, 66.0, -0.4, true, 1),
    ('Sample Dev', 'athlete-fit-3-month', 88, 2, 80.0, -0.2, true, 3), ('Sample Esha', 'longevity-fit-3-month', 2, 89, 70.0, 0, false, 1),
    ('Sample Farid', 'lean-fit-1-month', 1, 29, 85.0, 0, false, 1), ('Sample Gita', 'bear-build-3-month', 120, -28, 62.0, 0.2, true, 1)
  ) v (name, plan, bought, ends, weight, step, coached, every)
  loop
    n := n + 1;
    v_at := now() - make_interval(days => c.bought);
    select * into strict v_plan from public.plans where slug = c.plan;
    insert into public.users (name, email, phone, created_at) values (c.name, lower(replace(c.name, ' ', '.')) || '@demo.example', '+120255501' || lpad((n + 2)::text, 2, '0'), v_at) returning id into v_client;
    insert into public.checkout_orders (request_id, status, plan_id, user_id, name, email, phone, list_price_inr, amount_inr, provider, provider_order_id, created_at, paid_at)
      select gen_random_uuid(), 'paid', v_plan.id, id, name, email, phone, v_plan.price_inr, v_plan.price_inr, 'dummy', 'demo_order_' || n, v_at, v_at from public.users where id = v_client returning id into v_order;
    insert into public.memberships (client_id, plan_id, order_id, trainer_id, starts_on, ends_on, created_at)
      values (v_client, v_plan.id, v_order, case when c.coached then v_trainer end, private.today() - c.bought, private.today() + c.ends, v_at) returning id into v_member;
    insert into public.payments (order_id, client_id, membership_id, amount_inr, status, provider, provider_payment_id, created_at, paid_at)
      values (v_order, v_client, v_member, v_plan.price_inr, 'paid', 'dummy', 'demo_pay_' || n, v_at, v_at);
    insert into public.client_profiles (user_id, age, gender, height_cm, weight_kg, goal, experience, injuries, health_consent_at, health_consent_version, training_place, equipment, preferred_time)
      values (v_client, 25 + n, 'undisclosed', 165 + n, c.weight, 'Lose fat', '1_to_3_years', 'None (sample)', v_at, 'demo', 'gym', 'Full gym', 'morning');
    for w in 1 .. least(c.bought / 7, 12) loop
      continue when c.ends < 0 or w % c.every <> 0;
      insert into public.check_ins (client_id, week_start, weight_kg, note, entered_by, reviewed_at, trainer_note, created_at)
        values (v_client, private.week_of(private.today()) - 7 * w, c.weight + c.step * (c.bought / 7 - w), 'Sample note about the week.', 'client',
          case when w > 1 then now() - make_interval(days => 7 * w - 6) end, case when w = 2 then 'Sample reply. Keep the same depth next week.' end, now() - make_interval(days => 7 * w - 5));
    end loop;
    if c.coached then
      insert into public.workout_plans (client_id, trainer_id, type, content) values
        (v_client, v_trainer, 'workout', E'Mon: Lower, heavy\n- Back squat 5 x 5\n- Romanian deadlift 3 x 8\n- Leg press 3 x 10\n- Plank 3 x 40 sec\nTue: Upper, push\n- Bench press 4 x 6\n- Overhead press 3 x 8\nWed: Lower, volume\n- Front squat 4 x 8\n- Walking lunge 3 x 12\nFri: Upper, pull\n- Barbell row 4 x 8\n- Lat pulldown 3 x 10\nSat: Easy walk\n- Walk outside 30 min\n\nSample plan. Warm up for ten minutes first.'),
        (v_client, v_trainer, 'diet', E'Breakfast:\n- 3 eggs or 100 g paneer\n- 1 bowl of fruit\nLunch:\n- 1 cup rice\n- Dal\n- Vegetables\nDinner:\n- 2 rotis\n- 100 g fish or paneer\n\nSample diet plan.');
    end if;
  end loop;

  insert into public.pending_actions (type, client_id, pause_days, reason) select 'pause', id, 10, 'Sample request: travelling' from public.users where email = 'sample.asha@demo.example';
  insert into public.leads (request_id, name, phone, source, status, interest, goal, message, contact_consent_at, created_at) values
    (gen_random_uuid(), 'Sample Lead One', '+12025550121', 'form', 'new', 'online', 'Lose fat', 'Sample message: please call me.', now(), now() - interval '3 hours'),
    (gen_random_uuid(), 'Sample Lead Two', '+12025550122', 'chat', 'contacted', 'online', 'Build muscle', null, now(), now() - interval '2 days'),
    (gen_random_uuid(), 'Sample Lead Three', '+12025550123', 'coach_first', 'trial', 'gym', null, null, now(), now() - interval '5 days');
  perform private.lapse_clients();
end $$;
