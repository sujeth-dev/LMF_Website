-- A trainer's own ready-made plans. Names and notes of clients never go in here.
create table public.plan_templates (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null default private.my_trainer_id() references public.trainers (id),
  type public.workout_plan_type not null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  content text not null check (char_length(content) between 1 and 6000),
  created_at timestamptz not null default now(),
  unique (trainer_id, type, name)
);
alter table public.plan_templates enable row level security;
revoke all on public.plan_templates from anon, authenticated, service_role;

create policy "Trainer reads own ready-made plans" on public.plan_templates for select to authenticated
  using (trainer_id = (select private.my_trainer_id()));
create policy "Trainer adds own ready-made plans" on public.plan_templates for insert to authenticated
  with check (trainer_id = (select private.my_trainer_id()));
create policy "Trainer removes own ready-made plans" on public.plan_templates for delete to authenticated
  using (trainer_id = (select private.my_trainer_id()));
grant select, insert (type, name, content), delete on public.plan_templates to authenticated;
