-- Client, trainer and admin portals. Everyone uses their own login; the rules
-- below decide what each role can read or change. Functions run as the caller.

alter type public.lead_source add value 'lapsed';
create type public.workout_plan_type as enum ('workout', 'diet');
create type public.check_in_author as enum ('client', 'trainer');
create type public.pending_type as enum ('signup', 'plan_change', 'pause', 'refund');
create type public.pending_status as enum ('pending', 'approved', 'rejected');

-- Deactivated people keep their history but lose access.
alter table public.users add column active boolean not null default true;
-- Portal trainers appear on the website only when LMF says so.
alter table public.trainers add column on_site boolean not null default true;
alter table public.memberships add column ended_early_on date;
-- Lapsed clients return to the board without filling in a form.
alter table public.leads alter column contact_consent_at drop not null;
alter table public.leads add column client_id uuid references public.users (id);
alter table public.leads add column updated_at timestamptz not null default now();
alter table public.leads add column search text not null generated always as (lower(name || ' ' || phone)) stored;
create index leads_client_id_idx on public.leads (client_id);

-- Moved out of trainers, which visitors can read.
alter table public.trainers drop column whatsapp_number, drop column capacity;
create table public.trainer_settings (
  trainer_id uuid primary key references public.trainers (id) on delete cascade,
  whatsapp_number text check (whatsapp_number ~ '^\+[1-9][0-9]{7,14}$'),
  capacity smallint not null default 30 check (capacity between 0 and 500)
);

create table public.membership_pauses (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.users (id),
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on - 1)
);
create index membership_pauses_client_id_idx on public.membership_pauses (client_id, ends_on);

create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.users (id),
  trainer_id uuid references public.trainers (id),
  type public.workout_plan_type not null,
  content text not null default '' check (char_length(content) <= 6000),
  file_path text,
  updated_at timestamptz not null default now(),
  unique (client_id, type),
  check (content <> '' or file_path is not null),
  check (file_path is null or file_path like client_id::text || '/plans/%')
);
create index workout_plans_trainer_id_idx on public.workout_plans (trainer_id);

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.users (id),
  week_start date not null check (extract(isodow from week_start) = 1),
  weight_kg numeric(4, 1) not null check (weight_kg between 30 and 300),
  photo_path text,
  note text not null default '' check (char_length(note) <= 500),
  entered_by public.check_in_author not null,
  trainer_note text check (char_length(trainer_note) <= 1000),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (client_id, week_start),
  check (photo_path is null or photo_path like client_id::text || '/check-ins/%')
);

create table public.pending_actions (
  id uuid primary key default gen_random_uuid(),
  type public.pending_type not null,
  client_id uuid not null references public.users (id),
  plan_id uuid references public.plans (id),
  payment_id uuid references public.payments (id),
  pause_days smallint check (pause_days between 1 and 90),
  reason text not null default '' check (char_length(reason) <= 500),
  status public.pending_status not null default 'pending',
  decided_by uuid references public.users (id),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  check ((type = 'plan_change') = (plan_id is not null)),
  check ((type = 'refund') = (payment_id is not null)),
  check ((type = 'pause') = (pause_days is not null))
);
create unique index pending_actions_one_open on public.pending_actions (client_id, type) where status = 'pending';
create index pending_actions_plan_id_idx on public.pending_actions (plan_id);
create index pending_actions_payment_id_idx on public.pending_actions (payment_id);
create index pending_actions_decided_by_idx on public.pending_actions (decided_by);

-- Opens LMF's own order summary, so the waiver always applies.
create table public.payment_links (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.users (id),
  plan_id uuid not null references public.plans (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days'
);
create index payment_links_client_id_idx on public.payment_links (client_id);
create index payment_links_plan_id_idx on public.payment_links (plan_id);

-- Who is asking ---------------------------------------------------------------
create or replace function private.my_user_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.users where auth_user_id = (select auth.uid()) and active
$$;
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.users where auth_user_id = (select auth.uid()) and active and role = 'admin')
$$;
create function private.my_trainer_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select t.id from public.trainers t join public.users u on u.id = t.user_id
  where u.auth_user_id = (select auth.uid()) and u.active and u.role = 'trainer' and t.active
$$;
-- A trainer sees a client while the client's latest plan is with them, and for the
-- 14 days after it ends in which it can still be renewed.
create function private.my_clients() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select l.client_id from (
    select distinct on (m.client_id) m.client_id, m.trainer_id, m.ends_on from public.memberships m
    where m.status <> 'ended' and m.client_id in (select client_id from public.memberships where trainer_id = private.my_trainer_id())
    order by m.client_id, m.ends_on desc) l
  where l.trainer_id = private.my_trainer_id() and l.ends_on >= private.today() - 14
$$;
-- The trainer of the person asking, for the WhatsApp button.
create function private.my_coach_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select trainer_id from public.memberships
  where client_id = private.my_user_id() and status <> 'ended' and ends_on >= private.today()
  order by starts_on limit 1
$$;
create function private.has_live_plan(p_client uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships
    where client_id = p_client and status <> 'ended' and private.today() between starts_on and ends_on)
$$;
create function private.assert_admin() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
end $$;
-- Check-in weeks run Monday to Sunday in India.
create function private.week_of(p_day date) returns date
language sql immutable set search_path = '' as $$ select p_day - (extract(isodow from p_day)::integer - 1) $$;

-- Access ----------------------------------------------------------------------
alter table public.trainer_settings enable row level security;
alter table public.membership_pauses enable row level security;
alter table public.workout_plans enable row level security;
alter table public.check_ins enable row level security;
alter table public.pending_actions enable row level security;
alter table public.payment_links enable row level security;
revoke all on public.trainer_settings, public.membership_pauses, public.workout_plans, public.check_ins,
  public.pending_actions, public.payment_links from anon, authenticated, service_role;

drop policy "Read own account" on public.users;
drop policy "Read own memberships" on public.memberships;
drop policy "Read own payments" on public.payments;
drop policy "Read own profile" on public.client_profiles;
drop policy "Anyone can read active plans" on public.plans;
drop policy "Anyone can read active trainers" on public.trainers;

create policy "Read self, own clients, or all as admin" on public.users for select to authenticated
  using (auth_user_id = (select auth.uid()) or (select private.is_admin()) or id in (select private.my_clients()));
create policy "Admin adds clients and trainers" on public.users for insert to authenticated
  with check ((select private.is_admin()) and role in ('client', 'trainer') and auth_user_id is null);
create policy "Admin edits clients and trainers" on public.users for update to authenticated
  using ((select private.is_admin()) and role in ('client', 'trainer'))
  with check ((select private.is_admin()) and role in ('client', 'trainer'));
grant insert (name, email, phone, role), update (name, email, phone, active) on public.users to authenticated;

create policy "Read own, own clients', or all as admin" on public.memberships for select to authenticated
  using (client_id = (select private.my_user_id()) or (select private.is_admin()) or client_id in (select private.my_clients()));
create policy "Admin edits memberships" on public.memberships for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant update (trainer_id, starts_on, ends_on, status, ended_early_on) on public.memberships to authenticated;

create policy "Read own, own clients', or all as admin" on public.membership_pauses for select to authenticated
  using (client_id = (select private.my_user_id()) or (select private.is_admin()) or client_id in (select private.my_clients()));
create policy "Admin adds pauses" on public.membership_pauses for insert to authenticated with check ((select private.is_admin()));
create policy "Admin edits pauses" on public.membership_pauses for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, insert, update on public.membership_pauses to authenticated;

create policy "Read own, own clients', or all as admin" on public.client_profiles for select to authenticated
  using (user_id = (select private.my_user_id()) or (select private.is_admin()) or user_id in (select private.my_clients()));

-- Trainers have no way to read payments.
create policy "Read own, or all as admin" on public.payments for select to authenticated
  using (client_id = (select private.my_user_id()) or (select private.is_admin()));
create policy "Admin reads orders" on public.checkout_orders for select to authenticated using ((select private.is_admin()));
grant select on public.checkout_orders to authenticated;
create policy "Admin reads acceptances" on public.waiver_acceptances for select to authenticated using ((select private.is_admin()));
grant select on public.waiver_acceptances to authenticated;

create policy "Visitors read active plans" on public.plans for select to anon using (active);
create policy "Read active plans, or all as admin" on public.plans for select to authenticated
  using (active or (select private.is_admin()) or id in (select plan_id from public.memberships));
create policy "Admin adds plans" on public.plans for insert to authenticated with check ((select private.is_admin()) and type = 'online');
create policy "Admin edits online plans" on public.plans for update to authenticated
  using ((select private.is_admin()) and type = 'online') with check ((select private.is_admin()) and type = 'online');
grant insert (slug, type, program_slug, name, duration_months, price_inr, inclusions, sort, is_placeholder),
  update (price_inr, inclusions, active, is_placeholder, updated_at) on public.plans to authenticated;

create policy "Admin reads codes" on public.discount_codes for select to authenticated using ((select private.is_admin()));
create policy "Admin adds codes" on public.discount_codes for insert to authenticated with check ((select private.is_admin()));
create policy "Admin switches codes" on public.discount_codes for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, insert (code, percent_off, amount_off_inr, valid_from, valid_to, usage_limit), update (active) on public.discount_codes to authenticated;

create policy "Visitors read active trainers on the site" on public.trainers for select to anon using (active and on_site);
create policy "Read site trainers, self, own coach, or all as admin" on public.trainers for select to authenticated
  using ((active and on_site) or id = (select private.my_trainer_id()) or id = (select private.my_coach_id()) or (select private.is_admin()));
create policy "Admin adds trainers" on public.trainers for insert to authenticated with check ((select private.is_admin()));
create policy "Admin edits trainers" on public.trainers for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select (user_id), insert (user_id, slug, display_name, title, on_site), update (active) on public.trainers to authenticated;

create policy "Read own, own coach's, or all as admin" on public.trainer_settings for select to authenticated
  using (trainer_id = (select private.my_trainer_id()) or trainer_id = (select private.my_coach_id()) or (select private.is_admin()));
create policy "Admin adds trainer settings" on public.trainer_settings for insert to authenticated with check ((select private.is_admin()));
create policy "Admin edits trainer settings" on public.trainer_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, insert, update on public.trainer_settings to authenticated;

create policy "Read own, own clients', or all as admin" on public.workout_plans for select to authenticated
  using (client_id = (select private.my_user_id()) or (select private.is_admin()) or client_id in (select private.my_clients()));
create policy "Trainer writes own clients' plans" on public.workout_plans for insert to authenticated
  with check (client_id in (select private.my_clients()) and trainer_id = (select private.my_trainer_id()));
create policy "Trainer edits own clients' plans" on public.workout_plans for update to authenticated
  using (client_id in (select private.my_clients()))
  with check (client_id in (select private.my_clients()) and trainer_id = (select private.my_trainer_id()));
grant select, insert, update on public.workout_plans to authenticated;

create policy "Read own, own clients', or all as admin" on public.check_ins for select to authenticated
  using (client_id = (select private.my_user_id()) or (select private.is_admin()) or client_id in (select private.my_clients()));
-- Clients send this week's only. Trainers can fill in the last four weeks for them.
create policy "Client sends this week, trainer fills gaps" on public.check_ins for insert to authenticated
  with check (reviewed_at is null and trainer_note is null and (
    (entered_by = 'client' and client_id = (select private.my_user_id())
      and week_start = private.week_of(private.today()) and private.has_live_plan(client_id))
    or (entered_by = 'trainer' and client_id in (select private.my_clients())
      and week_start between private.week_of(private.today()) - 28 and private.week_of(private.today()))));
create policy "Trainer reviews own clients' check-ins" on public.check_ins for update to authenticated
  using (client_id in (select private.my_clients())) with check (client_id in (select private.my_clients()));
grant select, insert (client_id, week_start, weight_kg, photo_path, note, entered_by),
  update (trainer_note, reviewed_at) on public.check_ins to authenticated;

create policy "Read own, or all as admin" on public.pending_actions for select to authenticated
  using (client_id = (select private.my_user_id()) or (select private.is_admin()));
create policy "Client asks" on public.pending_actions for insert to authenticated
  with check (client_id = (select private.my_user_id()) and type <> 'signup' and status = 'pending'
    and decided_by is null and decided_at is null
    and (type <> 'pause' or private.has_live_plan(client_id))
    and (payment_id is null or exists (select 1 from public.payments p
      where p.id = payment_id and p.client_id = (select private.my_user_id()) and p.status = 'paid')));
create policy "Admin decides" on public.pending_actions for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, insert (type, client_id, plan_id, payment_id, pause_days, reason),
  update (status, decided_by, decided_at) on public.pending_actions to authenticated;

create policy "Read own, or all as admin" on public.payment_links for select to authenticated
  using (client_id = (select private.my_user_id()) or (select private.is_admin()));
create policy "Admin sends links" on public.payment_links for insert to authenticated with check ((select private.is_admin()));
grant select, insert (client_id, plan_id) on public.payment_links to authenticated;
grant select on public.payment_links to service_role;

create policy "Admin reads leads" on public.leads for select to authenticated using ((select private.is_admin()));
create policy "Admin edits leads" on public.leads for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, update (status, notes, client_id, updated_at) on public.leads to authenticated;

-- Files: <client id>/plans/... and <client id>/check-ins/... Admins do not see progress photos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('client-files', 'client-files', false, 4194304, '{application/pdf,image/jpeg,image/png,image/webp}') on conflict do nothing;
create policy "LMF read client files" on storage.objects for select to authenticated
  using (bucket_id = 'client-files' and (
    split_part(name, '/', 1) = (select private.my_user_id())::text
    or split_part(name, '/', 1) in (select c::text from private.my_clients() c)
    or (split_part(name, '/', 2) = 'plans' and (select private.is_admin()))));
create policy "LMF add client files" on storage.objects for insert to authenticated
  with check (bucket_id = 'client-files' and split_part(name, '/', 2) in ('plans', 'check-ins') and (
    (split_part(name, '/', 1) = (select private.my_user_id())::text and split_part(name, '/', 2) = 'check-ins')
    or split_part(name, '/', 1) in (select c::text from private.my_clients() c)));
create policy "LMF replace plan files" on storage.objects for delete to authenticated
  using (bucket_id = 'client-files' and split_part(name, '/', 2) = 'plans'
    and split_part(name, '/', 1) in (select c::text from private.my_clients() c));

-- The shared figures ------------------------------------------------------------
-- Full weeks that have passed in which the client was expected to check in:
-- a plan covered both ends of the week and no pause touched it.
create function private.due_weeks(p_client uuid, p_from date, p_to date) returns setof date
language sql stable set search_path = '' as $$
  select w::date from generate_series(private.week_of(p_from)::timestamp, p_to::timestamp, interval '7 days') w
  where w::date >= p_from and w::date + 6 < private.today() and w::date + 6 <= p_to
    and exists (select 1 from public.memberships m where m.client_id = p_client
      and w::date between m.starts_on and least(m.ends_on, m.ended_early_on))
    and exists (select 1 from public.memberships m where m.client_id = p_client
      and w::date + 6 between m.starts_on and least(m.ends_on, m.ended_early_on))
    and not exists (select 1 from public.membership_pauses p where p.client_id = p_client
      and p.starts_on <= w::date + 6 and p.ends_on >= w::date)
$$;

-- One row per client the reader may see. Every page and report takes its figures from here.
create view public.client_overview with (security_invoker = true) as
select u.id, u.name, u.email, u.phone, u.created_at,
  lower(concat_ws(' ', u.name, u.phone, u.email)) as search,
  case when not u.active then 'inactive' when m.id is null then 'no_plan'
    when m.status = 'ended' or m.ends_on < private.today() then 'ended'
    when pause.ends_on is not null then 'paused' else 'active' end as status,
  pause.ends_on as paused_until,
  m.id as membership_id, m.plan_id, p.name as plan_name, p.program_slug, p.duration_months,
  m.starts_on, last.ends_on,
  case when m.status <> 'ended' and last.ends_on >= private.today() then last.ends_on - private.today() else 0 end as days_left,
  m.trainer_id, t.display_name as trainer_name,
  c.weight_kg as latest_weight, cp.weight_kg as start_weight, cp.weight_kg - c.weight_kg as weight_lost,
  cp.goal, c.week_start as last_check_in,
  weeks.due as weeks_due, weeks.done as weeks_done, coalesce(weeks.missed_last, false) as missed_last
from public.users u
left join public.client_profiles cp on cp.user_id = u.id
left join lateral (select * from public.memberships x where x.client_id = u.id
  order by (x.status <> 'ended' and private.today() between x.starts_on and x.ends_on) desc, (x.status <> 'ended') desc, x.ends_on desc limit 1) m on true
left join lateral (select max(x.ends_on) as ends_on from public.memberships x
  where x.client_id = u.id and (x.status <> 'ended' or m.status = 'ended')) last on true
left join lateral (select max(x.ends_on) as ends_on from public.membership_pauses x
  where x.client_id = u.id and private.today() between x.starts_on and x.ends_on) pause on true
left join public.plans p on p.id = m.plan_id
left join public.trainers t on t.id = m.trainer_id
left join lateral (select weight_kg, week_start from public.check_ins x where x.client_id = u.id order by week_start desc limit 1) c on true
left join lateral (select count(*)::integer as due, count(ci.id)::integer as done,
    bool_or(ci.id is null and w = private.week_of(private.today()) - 7) as missed_last
  from private.due_weeks(u.id, private.week_of(private.today()) - 28, private.today()) w
  left join public.check_ins ci on ci.client_id = u.id and ci.week_start = w) weeks on true
where u.role = 'client';
revoke all on public.client_overview from public, anon, authenticated, service_role;
grant select on public.client_overview to authenticated;

-- Totals for whoever asks: a trainer's own clients, or everyone for an admin.
create function public.portal_numbers() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'clients', count(*) filter (where status in ('active', 'paused')),
    'active', count(*) filter (where status = 'active'),
    'ending', count(*) filter (where status in ('active', 'paused') and days_left <= 7),
    'missed', count(*) filter (where status = 'active' and missed_last),
    'no_trainer', count(*) filter (where status in ('active', 'paused') and trainer_id is null),
    'weeks_due', coalesce(sum(weeks_due), 0), 'weeks_done', coalesce(sum(weeks_done), 0),
    'to_review', (select count(*) from public.check_ins where reviewed_at is null),
    'renewals_month', (select count(*) from public.memberships m
      where (m.created_at at time zone 'Asia/Kolkata')::date >= date_trunc('month', private.today())::date
        and exists (select 1 from public.memberships b where b.client_id = m.client_id and b.created_at < m.created_at)))
  from public.client_overview
$$;

-- One row per payment, for the admin. "open" is money still to collect: the last
-- try on an order was due or failed, and the buyer has not paid since.
create view public.payment_list with (security_invoker = true) as
select p.id, p.client_id, o.id as order_id, lower(concat_ws(' ', o.name, o.phone, pl.name, p.provider_payment_id)) as search, o.name, o.phone, o.plan_id, pl.name as plan_name, pl.duration_months, o.kind,
  p.amount_inr, p.status, p.provider, p.provider_payment_id, coalesce(p.paid_at, p.created_at) as at,
  p.status in ('due', 'failed') and o.status <> 'paid'
    and p.id = (select x.id from public.payments x where x.order_id = o.id order by x.created_at desc, x.id limit 1)
    and not exists (select 1 from public.checkout_orders n where n.status = 'paid' and n.paid_at > o.created_at
      and (n.phone = o.phone or n.email = o.email)) as open,
  exists (select 1 from public.pending_actions a where a.payment_id = p.id and a.status = 'pending') as refund_asked
from public.payments p join public.checkout_orders o on o.id = p.order_id join public.plans pl on pl.id = o.plan_id;
revoke all on public.payment_list from public, anon, authenticated, service_role;
grant select on public.payment_list to authenticated;

create view public.discount_code_list with (security_invoker = true) as
select c.*, (select count(*) from public.checkout_orders o where o.discount_code_id = c.id and o.status = 'paid') as used from public.discount_codes c;
revoke all on public.discount_code_list from public, anon, authenticated, service_role;
grant select on public.discount_code_list to authenticated;

create function public.admin_numbers() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  perform private.assert_admin();
  return public.portal_numbers() || jsonb_build_object(
    'new_leads', (select count(*) from public.leads where status = 'new'),
    'pending', (select coalesce(jsonb_object_agg(type, n), '{}') from (select type, count(*) n from public.pending_actions where status = 'pending' group by type) p),
    'unpaid', (select count(*) from public.payment_list where open),
    'unpaid_inr', (select coalesce(sum(amount_inr), 0) from public.payment_list where open),
    'revenue_month_inr', (select coalesce(sum(amount_inr), 0) from public.payments where status = 'paid'
      and (paid_at at time zone 'Asia/Kolkata')::date >= date_trunc('month', private.today())::date));
end $$;

-- Admin only. Revenue leaves out refunds. A renewal is any plan bought after an earlier one.
create function public.admin_report(p_from date, p_to date, p_trainer uuid default null) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare v jsonb;
begin
  perform private.assert_admin();
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 1100 then
    raise exception 'bad dates' using errcode = '22023';
  end if;
  with m as (
    select x.*, (x.created_at at time zone 'Asia/Kolkata')::date as sold_on,
      exists (select 1 from public.memberships b where b.client_id = x.client_id and b.created_at < x.created_at) as renewal,
      exists (select 1 from public.memberships n where n.client_id = x.client_id and n.created_at > x.created_at) as renewed,
      least(x.ends_on, x.ended_early_on) as finished_on
    from public.memberships x where p_trainer is null or x.trainer_id = p_trainer
  ), pay as (
    select p.amount_inr, p.status, (p.paid_at at time zone 'Asia/Kolkata')::date as day, m.plan_id, m.trainer_id
    from public.payments p join m on m.id = p.membership_id where p.paid_at is not null
  ), co as (
    select * from public.client_overview where p_trainer is null or trainer_id = p_trainer
  ), checks as (
    select co.trainer_id, count(*) as due, count(ci.id) as done
    from co cross join lateral private.due_weeks(co.id, p_from, p_to) w
    left join public.check_ins ci on ci.client_id = co.id and ci.week_start = w group by co.trainer_id
  ), l as (select * from public.leads where source <> 'lapsed' and (created_at at time zone 'Asia/Kolkata')::date between p_from and p_to)
  select jsonb_build_object(
    'revenue', (select coalesce(sum(amount_inr) filter (where status = 'paid'), 0) from pay where day between p_from and p_to),
    'refunded', (select coalesce(sum(amount_inr) filter (where status = 'refunded'), 0) from pay where day between p_from and p_to),
    'new_clients', (select count(*) from m where sold_on between p_from and p_to and not renewal),
    'renewals', (select count(*) from m where sold_on between p_from and p_to and renewal),
    'cancellations', (select count(distinct client_id) from m where ended_early_on between p_from and p_to),
    'leads', (select count(*) from l), 'leads_joined', (select count(*) from l where status = 'joined'),
    'months', (select coalesce(jsonb_agg(jsonb_build_object('month', to_char(d, 'YYYY-MM'), 'revenue',
        (select coalesce(sum(amount_inr), 0) from pay where status = 'paid' and date_trunc('month', day) = d)) order by d), '[]')
      from generate_series(date_trunc('month', p_to::timestamp) - interval '11 months', date_trunc('month', p_to::timestamp), interval '1 month') d),
    'plans', (select coalesce(jsonb_agg(r order by r.sold desc, r.name), '[]') from (
      select p.name, (select count(*) from co where co.plan_id = p.id and co.status in ('active', 'paused')) as clients,
        (select count(*) from m where m.plan_id = p.id and sold_on between p_from and p_to) as sold,
        (select coalesce(sum(amount_inr), 0) from pay where pay.plan_id = p.id and status = 'paid' and day between p_from and p_to) as revenue,
        (select count(*) from m where m.plan_id = p.id and finished_on between p_from and least(p_to, private.today() - 1)) as finished,
        (select count(*) from m where m.plan_id = p.id and finished_on between p_from and least(p_to, private.today() - 1) and renewed) as renewed
      from public.plans p where p.type = 'online' and exists (select 1 from m where m.plan_id = p.id)) r),
    'trainers', (select coalesce(jsonb_agg(r order by r.name), '[]') from (
      select t.id, t.display_name as name, (select count(*) from co where co.trainer_id = t.id and co.status in ('active', 'paused')) as clients,
        (select count(*) from m where m.trainer_id = t.id and finished_on between p_from and least(p_to, private.today() - 1)) as finished,
        (select count(*) from m where m.trainer_id = t.id and finished_on between p_from and least(p_to, private.today() - 1) and renewed) as renewed,
        coalesce((select due from checks where checks.trainer_id = t.id), 0) as weeks_due,
        coalesce((select done from checks where checks.trainer_id = t.id), 0) as weeks_done,
        (select round(avg(weight_lost), 1) from co where co.trainer_id = t.id and weight_lost is not null) as avg_weight_lost
      from public.trainers t where t.user_id is not null and (p_trainer is null or t.id = p_trainer)
        and (t.active or exists (select 1 from m where m.trainer_id = t.id))) r)
  ) into v;
  return v;
end $$;

-- Admin actions -----------------------------------------------------------------
create function public.admin_assign_trainer(p_client uuid, p_trainer uuid) returns text
language plpgsql set search_path = '' as $$
begin
  perform private.assert_admin();
  if p_trainer is not null then
    -- Locked, so two assignments cannot both take the last place.
    perform 1 from public.trainer_settings where trainer_id = p_trainer for update;
    if not exists (select 1 from public.trainers where id = p_trainer and active and user_id is not null) then return 'trainer'; end if;
    if (select count(*) from public.client_overview where trainer_id = p_trainer and status in ('active', 'paused') and id <> p_client)
      >= (select capacity from public.trainer_settings where trainer_id = p_trainer) then return 'full'; end if;
  end if;
  update public.memberships set trainer_id = p_trainer
    where client_id = p_client and status <> 'ended' and ends_on >= private.today();
  if not found then return 'no_plan'; end if;
  if p_trainer is not null then
    update public.pending_actions set status = 'approved', decided_by = private.my_user_id(), decided_at = now()
      where client_id = p_client and type = 'signup' and status = 'pending';
  end if;
  return 'ok';
end $$;

-- A pause adds the same number of days to this plan and moves later ones.
create function public.admin_pause(p_client uuid, p_days integer) returns text
language plpgsql set search_path = '' as $$
declare v_now public.memberships;
begin
  perform private.assert_admin();
  if p_days is null or p_days not between 1 and 90 then return 'days'; end if;
  perform 1 from public.users where id = p_client for update;
  if exists (select 1 from public.membership_pauses where client_id = p_client and ends_on >= private.today()) then return 'already'; end if;
  select * into v_now from public.memberships where client_id = p_client and status <> 'ended' and private.today() between starts_on and ends_on;
  if not found then return 'no_plan'; end if;
  insert into public.membership_pauses (client_id, starts_on, ends_on) values (p_client, private.today(), private.today() + p_days - 1);
  update public.memberships set ends_on = ends_on + p_days, starts_on = case when id = v_now.id then starts_on else starts_on + p_days end
    where client_id = p_client and status <> 'ended' and ends_on >= private.today();
  return 'ok';
end $$;

-- Ends a pause today and takes back the unused days.
create function public.admin_resume(p_client uuid) returns text
language plpgsql set search_path = '' as $$
declare v_pause public.membership_pauses; v_left integer; v_now uuid;
begin
  perform private.assert_admin();
  perform 1 from public.users where id = p_client for update;
  select * into v_pause from public.membership_pauses where client_id = p_client and private.today() between starts_on and ends_on;
  if not found then return 'not_paused'; end if;
  v_left := v_pause.ends_on - private.today() + 1;
  update public.membership_pauses set ends_on = private.today() - 1 where id = v_pause.id;
  select id into v_now from public.memberships where client_id = p_client and status <> 'ended' and private.today() between starts_on and ends_on;
  update public.memberships set ends_on = ends_on - v_left, starts_on = case when id = v_now then starts_on else starts_on - v_left end
    where client_id = p_client and status <> 'ended' and ends_on >= private.today();
  return 'ok';
end $$;

create function public.admin_extend(p_client uuid, p_days integer) returns text
language plpgsql set search_path = '' as $$
begin
  perform private.assert_admin();
  if p_days is null or p_days not between 1 and 90 then return 'days'; end if;
  perform 1 from public.users where id = p_client for update;
  update public.memberships set ends_on = ends_on + p_days where id = (
    select id from public.memberships where client_id = p_client and status <> 'ended' and ends_on >= private.today() order by ends_on desc limit 1);
  return case when found then 'ok' else 'no_plan' end;
end $$;

-- Ends all running plans today. Money is handled separately, as a refund.
create function public.admin_end_plan(p_client uuid) returns text
language plpgsql set search_path = '' as $$
begin
  perform private.assert_admin();
  update public.memberships set status = 'ended', ended_early_on = private.today()
    where client_id = p_client and status <> 'ended' and ends_on >= private.today();
  if not found then return 'no_plan'; end if;
  update public.membership_pauses set ends_on = greatest(starts_on - 1, private.today() - 1) where client_id = p_client and ends_on >= private.today();
  update public.pending_actions set status = 'rejected', decided_by = private.my_user_id(), decided_at = now()
    where client_id = p_client and status = 'pending' and type in ('signup', 'pause', 'plan_change');
  return 'ok';
end $$;

create function public.admin_set_active(p_user uuid, p_active boolean) returns text
language plpgsql set search_path = '' as $$
declare v_user public.users;
begin
  perform private.assert_admin();
  update public.users set active = p_active where id = p_user and role in ('client', 'trainer') returning * into v_user;
  if not found then return 'missing'; end if;
  if v_user.role = 'trainer' then
    update public.trainers set active = p_active where user_id = p_user;
    if not p_active then
      update public.memberships set trainer_id = null where status <> 'ended' and ends_on >= private.today()
        and trainer_id in (select id from public.trainers where user_id = p_user);
    end if;
  elsif not p_active then
    perform public.admin_end_plan(p_user);
  end if;
  return 'ok';
end $$;

create function public.admin_add_trainer(p_name text, p_email text, p_phone text, p_title text, p_capacity integer) returns text
language plpgsql set search_path = '' as $$
declare v_user uuid; v_trainer uuid;
begin
  perform private.assert_admin();
  if exists (select 1 from public.users where role <> 'client' and (email = lower(p_email) or phone = p_phone)) then return 'exists'; end if;
  insert into public.users (name, email, phone, role) values (btrim(p_name), lower(p_email), p_phone, 'trainer') returning id into v_user;
  insert into public.trainers (user_id, slug, display_name, title, on_site)
    values (v_user, 'trainer-' || v_user, btrim(p_name), btrim(p_title), false) returning id into v_trainer;
  insert into public.trainer_settings (trainer_id, whatsapp_number, capacity) values (v_trainer, p_phone, p_capacity);
  return 'ok';
end $$;

-- The client then pays through a link, which is where they accept the waiver.
create function public.admin_convert_lead(p_lead uuid, p_name text, p_email text, p_phone text) returns text
language plpgsql set search_path = '' as $$
declare v_ids uuid[]; v_new uuid;
begin
  perform private.assert_admin();
  perform 1 from public.leads where id = p_lead and client_id is null for update;
  if not found then return 'done'; end if;
  select array_agg(id) into v_ids from public.users where role = 'client' and (email = lower(p_email) or phone = p_phone);
  if cardinality(v_ids) > 1 then return 'multiple'; end if;
  if v_ids is null then
    insert into public.users (name, email, phone, role) values (btrim(p_name), lower(p_email), p_phone, 'client') returning id into v_new;
  end if;
  update public.leads set status = 'joined', client_id = coalesce(v_new, v_ids[1]), updated_at = now() where id = p_lead;
  return 'ok';
end $$;

-- Refunds are decided here only after the payment company has confirmed them.
create function public.admin_decide(p_id uuid, p_approve boolean, p_trainer uuid default null) returns text
language plpgsql set search_path = '' as $$
declare a public.pending_actions; v_result text := 'ok';
begin
  perform private.assert_admin();
  select * into a from public.pending_actions where id = p_id and status = 'pending' for update;
  if not found then return 'done'; end if;
  if p_approve then
    if a.type = 'signup' and p_trainer is not null then v_result := public.admin_assign_trainer(a.client_id, p_trainer);
    elsif a.type = 'pause' then v_result := public.admin_pause(a.client_id, a.pause_days);
    elsif a.type = 'plan_change' then insert into public.payment_links (client_id, plan_id) values (a.client_id, a.plan_id);
    elsif a.type = 'refund' and not exists (select 1 from public.payments where id = a.payment_id and status = 'refunded') then
      return 'not_refunded';
    end if;
    if v_result <> 'ok' then return v_result; end if;
  end if;
  update public.pending_actions set status = case when p_approve then 'approved' else 'rejected' end::public.pending_status,
    decided_by = private.my_user_id(), decided_at = now() where id = p_id;
  return 'ok';
end $$;

-- Automatic steps -----------------------------------------------------------------
-- A new membership closes the matching lead and, without a trainer, asks the admin for one.
create function private.after_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Buying a plan opens a closed account again.
  update public.users set active = true where id = new.client_id and not active;
  update public.leads l set status = 'joined', client_id = u.id, updated_at = now() from public.users u
    where u.id = new.client_id and l.status <> 'joined' and (l.client_id = u.id or l.phone = u.phone or lower(l.email) = u.email);
  if new.trainer_id is null then
    insert into public.pending_actions (type, client_id) values ('signup', new.client_id) on conflict do nothing;
  end if;
  return new;
end $$;
create trigger memberships_after_insert after insert on public.memberships
  for each row execute function private.after_membership();

-- Fourteen days after the last plan ends, the client goes back on the Leads board.
create function private.lapse_clients() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer := 0; r record; v_lead uuid;
begin
  for r in select u.id, u.name, u.phone, u.email from public.users u
    where u.role = 'client' and u.active and u.phone is not null
      and exists (select 1 from public.memberships m where m.client_id = u.id)
      and not exists (select 1 from public.memberships m where m.client_id = u.id
        and least(m.ends_on, m.ended_early_on) >= private.today() - 14)
      and not exists (select 1 from public.leads l where l.client_id = u.id and l.status <> 'joined')
      -- Once per lapse: a lead already worked since the plan ended stays as the admin left it.
      and not exists (select 1 from public.leads l where l.client_id = u.id and l.source = 'lapsed'
        and l.created_at > (select max(created_at) from public.memberships m where m.client_id = u.id))
  loop
    insert into public.leads (request_id, name, phone, email, source, status, interest, client_id)
      values (gen_random_uuid(), r.name, r.phone, r.email, 'lapsed', 'lapsed', 'online', r.id) returning id into v_lead;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    -- 00:35 in India, every day.
    perform cron.schedule('lapse-clients', '5 19 * * *', 'select private.lapse_clients()');
  end if;
end $$;

-- Who may call what ---------------------------------------------------------------
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on all functions in schema private to service_role;
grant execute on function private.my_user_id, private.is_admin, private.my_trainer_id, private.my_clients, private.my_coach_id,
  private.has_live_plan, private.assert_admin, private.week_of, private.today, private.due_weeks to authenticated;
revoke all on function public.portal_numbers, public.admin_numbers, public.admin_report, public.admin_assign_trainer,
  public.admin_pause, public.admin_resume, public.admin_extend, public.admin_end_plan, public.admin_set_active,
  public.admin_add_trainer, public.admin_convert_lead, public.admin_decide from public, anon, authenticated, service_role;
grant execute on function public.portal_numbers, public.admin_numbers, public.admin_report, public.admin_assign_trainer,
  public.admin_pause, public.admin_resume, public.admin_extend, public.admin_end_plan, public.admin_set_active,
  public.admin_add_trainer, public.admin_convert_lead, public.admin_decide to authenticated;
