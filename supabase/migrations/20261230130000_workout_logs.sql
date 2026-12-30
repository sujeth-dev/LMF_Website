-- A finished workout: which day of the plan it was, and the weights used.
-- Any day of the plan can be done on any day of its week, so a missed one is not lost.
create table public.workout_logs (
  client_id uuid not null references public.users (id),
  week_start date not null check (extract(isodow from week_start) = 1),
  day smallint not null check (day between 0 and 6),
  title text not null check (char_length(title) between 1 and 300),
  -- Exercise name to kg, for example {"Back squat": 62.5}.
  lifts jsonb not null default '{}' check (jsonb_typeof(lifts) = 'object' and pg_column_size(lifts) <= 4000
    and not jsonb_path_exists(lifts, '$.* ? (@.type() != "number" || @ <= 0 || @ > 500)')),
  done_on date not null default private.today(),
  created_at timestamptz not null default now(),
  primary key (client_id, week_start, day)
);
alter table public.workout_logs enable row level security;
revoke all on public.workout_logs from anon, authenticated, service_role;

create policy "Read own, own clients', or all as admin" on public.workout_logs for select to authenticated
  using (client_id = (select private.my_user_id()) or (select private.is_admin()) or client_id in (select private.my_clients()));
create policy "Client finishes this week's workouts" on public.workout_logs for insert to authenticated
  with check (client_id = (select private.my_user_id())
    and week_start = private.week_of((select private.today())) and private.has_live_plan(client_id));
create policy "Client undoes this week's workouts" on public.workout_logs for delete to authenticated
  using (client_id = (select private.my_user_id()) and week_start = private.week_of((select private.today())));
grant select, insert (client_id, week_start, day, title, lifts), delete on public.workout_logs to authenticated;

-- A plan repeats for four weeks. This is the Monday it began, so the trainer can see when a new one is due.
alter table public.workout_plans add column starts_on date;
update public.workout_plans set starts_on = private.week_of((updated_at at time zone 'Asia/Kolkata')::date);
alter table public.workout_plans alter column starts_on set default private.week_of(private.today()),
  alter column starts_on set not null, add check (extract(isodow from starts_on) = 1);
