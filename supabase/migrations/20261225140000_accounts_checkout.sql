-- Accounts, checkout, payments, memberships and the first-login profile.
-- All writes to orders, payments and memberships go through functions that only
-- the server can call. Members read their own rows and write only their profile.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create type public.user_role as enum ('client', 'trainer', 'admin');
create type public.payment_provider as enum ('dummy', 'razorpay');
create type public.order_status as enum ('created', 'pending', 'failed', 'paid');
create type public.order_kind as enum ('new', 'renewal', 'upgrade');
create type public.payment_status as enum ('paid', 'due', 'failed', 'refunded');
create type public.membership_status as enum ('active', 'paused', 'ended');

-- One switch per database. Test payments and placeholder plans work only while
-- it is on, and it is off unless someone turns it on. Keep it off in production.
create table private.settings (
  only_row boolean primary key default true check (only_row),
  allow_test_payments boolean not null default false
);
insert into private.settings default values;
alter table private.settings enable row level security;
grant select on private.settings to service_role;

alter table public.legal_texts add column is_placeholder boolean not null default false;

-- A client exists from the moment an order is paid; auth_user_id is filled in at
-- first login. Staff rows are added by LMF with their role set.
create table public.users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  auth_provider text check (auth_provider in ('google', 'phone')),
  role public.user_role not null default 'client',
  name text not null,
  email text check (email = lower(email)),
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  created_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);
create index users_email_idx on public.users (email);
create index users_phone_idx on public.users (phone);

alter table public.trainers
  add constraint trainers_user_id_fkey foreign key (user_id) references public.users (id) on delete set null;

create table public.client_profiles (
  user_id uuid primary key references public.users (id) on delete cascade,
  age smallint not null check (age between 18 and 100),
  gender text not null check (gender in ('female', 'male', 'other', 'undisclosed')),
  height_cm numeric(4, 1) not null check (height_cm between 100 and 250),
  weight_kg numeric(4, 1) not null check (weight_kg between 30 and 300),
  goal text not null check (char_length(goal) between 1 and 80),
  experience text not null check (experience in ('new', 'under_1_year', '1_to_3_years', 'over_3_years')),
  injuries text not null check (char_length(injuries) between 1 and 1000),
  health_consent_at timestamptz not null,
  health_consent_version text not null,
  training_place text not null check (training_place in ('home', 'gym', 'both')),
  equipment text not null check (char_length(equipment) between 1 and 500),
  preferred_time text not null check (preferred_time in ('morning', 'afternoon', 'evening')),
  profile_complete boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and code ~ '^[A-Z0-9-]{3,30}$'),
  percent_off smallint check (percent_off between 1 and 100),
  amount_off_inr integer check (amount_off_inr > 0),
  valid_from date,
  valid_to date,
  usage_limit integer check (usage_limit > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (num_nonnulls(percent_off, amount_off_inr) = 1)
);

create table public.checkout_orders (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  kind public.order_kind not null default 'new',
  status public.order_status not null default 'created',
  plan_id uuid not null references public.plans (id),
  user_id uuid references public.users (id),
  name text not null,
  email text not null,
  phone text not null,
  list_price_inr integer not null check (list_price_inr > 0),
  discount_inr integer not null default 0 check (discount_inr >= 0),
  amount_inr integer not null check (amount_inr > 0),
  discount_code_id uuid references public.discount_codes (id),
  provider public.payment_provider not null,
  provider_order_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  unique (provider, provider_order_id),
  check (amount_inr = list_price_inr - discount_inr)
);
create index checkout_orders_plan_id_idx on public.checkout_orders (plan_id);
create index checkout_orders_user_id_idx on public.checkout_orders (user_id);
create index checkout_orders_discount_idx on public.checkout_orders (discount_code_id, status);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.users (id),
  plan_id uuid not null references public.plans (id),
  order_id uuid not null unique references public.checkout_orders (id),
  trainer_id uuid references public.trainers (id),
  starts_on date not null,
  ends_on date not null,
  status public.membership_status not null default 'active',
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index memberships_client_id_idx on public.memberships (client_id, ends_on desc);
create index memberships_plan_id_idx on public.memberships (plan_id);
create index memberships_trainer_id_idx on public.memberships (trainer_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.checkout_orders (id),
  client_id uuid references public.users (id),
  membership_id uuid references public.memberships (id),
  amount_inr integer not null check (amount_inr > 0),
  status public.payment_status not null,
  provider public.payment_provider not null,
  provider_payment_id text not null,
  invoice_url text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  unique (provider, provider_payment_id)
);
create index payments_order_id_idx on public.payments (order_id);
create index payments_client_id_idx on public.payments (client_id, created_at desc);
create index payments_membership_id_idx on public.payments (membership_id);

-- Every event from a payment provider, once.
create table public.payment_events (
  provider public.payment_provider not null,
  event_id text not null,
  order_id uuid references public.checkout_orders (id),
  type text not null,
  outcome text not null,
  received_at timestamptz not null default now(),
  primary key (provider, event_id)
);
create index payment_events_order_id_idx on public.payment_events (order_id);

create table public.waiver_acceptances (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.checkout_orders (id),
  name text not null,
  email text not null,
  phone text not null,
  plan_id uuid not null references public.plans (id),
  payment_id uuid references public.payments (id),
  user_id uuid references public.users (id),
  waiver_version text not null,
  terms_version text not null,
  accepted_at timestamptz not null default now()
);
create index waiver_acceptances_plan_id_idx on public.waiver_acceptances (plan_id);
create index waiver_acceptances_payment_id_idx on public.waiver_acceptances (payment_id);
create index waiver_acceptances_user_id_idx on public.waiver_acceptances (user_id);

-- Proof of consent. The only change ever allowed is filling in the payment and
-- the member once, for every role including the server.
create function private.protect_waiver_acceptance() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
    and (old.payment_id is null or new.payment_id = old.payment_id)
    and (old.user_id is null or new.user_id = old.user_id)
    and to_jsonb(new) - array['payment_id', 'user_id'] = to_jsonb(old) - array['payment_id', 'user_id']
  then return new; end if;
  raise exception 'waiver acceptances cannot be changed or deleted';
end $$;
create trigger waiver_acceptances_append_only before update or delete on public.waiver_acceptances
  for each row execute function private.protect_waiver_acceptance();
create trigger waiver_acceptances_no_truncate before truncate on public.waiver_acceptances
  for each statement execute function private.protect_waiver_acceptance();

-- Access ---------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.client_profiles enable row level security;
alter table public.discount_codes enable row level security;
alter table public.checkout_orders enable row level security;
alter table public.memberships enable row level security;
alter table public.payments enable row level security;
alter table public.payment_events enable row level security;
alter table public.waiver_acceptances enable row level security;

revoke all on public.users, public.client_profiles, public.discount_codes, public.checkout_orders,
  public.memberships, public.payments, public.payment_events, public.waiver_acceptances
  from anon, authenticated;

create function private.my_user_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.users where auth_user_id = (select auth.uid())
$$;
revoke all on function private.my_user_id from public;
grant execute on function private.my_user_id to authenticated;

grant select on public.users, public.client_profiles, public.memberships, public.payments to authenticated;
grant insert, update on public.client_profiles to authenticated;

create policy "Read own account" on public.users for select to authenticated
  using (auth_user_id = (select auth.uid()));
create policy "Read own memberships" on public.memberships for select to authenticated
  using (client_id = (select private.my_user_id()));
create policy "Read own payments" on public.payments for select to authenticated
  using (client_id = (select private.my_user_id()));
create policy "Read own profile" on public.client_profiles for select to authenticated
  using (user_id = (select private.my_user_id()));
create policy "Create own profile" on public.client_profiles for insert to authenticated
  with check (user_id = (select private.my_user_id()));
create policy "Change own profile" on public.client_profiles for update to authenticated
  using (user_id = (select private.my_user_id())) with check (user_id = (select private.my_user_id()));

-- Runs as the member, so the policies above decide what it may touch.
create function public.save_client_profile(
  p_age smallint, p_gender text, p_height_cm numeric, p_weight_kg numeric, p_goal text,
  p_experience text, p_injuries text, p_training_place text, p_equipment text,
  p_preferred_time text, p_health_consent boolean, p_health_consent_version text
) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_health_consent is not true then raise exception 'health consent required' using errcode = '22023'; end if;
  insert into public.client_profiles as c (user_id, age, gender, height_cm, weight_kg, goal, experience,
      injuries, training_place, equipment, preferred_time, health_consent_at, health_consent_version)
    values (private.my_user_id(), p_age, p_gender, p_height_cm, p_weight_kg, btrim(p_goal), p_experience,
      btrim(p_injuries), p_training_place, btrim(p_equipment), p_preferred_time, now(), p_health_consent_version)
    on conflict (user_id) do update set age = excluded.age, gender = excluded.gender,
      height_cm = excluded.height_cm, weight_kg = excluded.weight_kg, goal = excluded.goal,
      experience = excluded.experience, injuries = excluded.injuries, training_place = excluded.training_place,
      equipment = excluded.equipment, preferred_time = excluded.preferred_time,
      health_consent_at = excluded.health_consent_at, health_consent_version = excluded.health_consent_version,
      updated_at = now();
end $$;
revoke all on function public.save_client_profile from public, anon;
grant execute on function public.save_client_profile to authenticated;

-- Checkout -------------------------------------------------------------------
create function private.today(p_at timestamptz default now()) returns date language sql stable set search_path = '' as $$
  select (p_at at time zone 'Asia/Kolkata')::date
$$;

-- Last day of a plan, counted in calendar months. That day is still included.
create function private.last_day(p_start date, p_months integer) returns date language sql immutable set search_path = '' as $$
  select (p_start + make_interval(months => p_months))::date - 1
$$;

-- True while the visitor is within p_max tries this hour.
create function private.within_limit(p_key text, p_max integer) returns boolean
language plpgsql set search_path = '' as $$
declare v_hits integer;
begin
  delete from public.lead_throttle where window_start < now() - interval '1 day';
  insert into public.lead_throttle as t (client_hash, window_start)
    values (p_key, date_trunc('hour', now()))
    on conflict (client_hash, window_start) do update set hits = t.hits + 1
    returning hits into v_hits;
  return v_hits <= p_max;
end $$;

create function private.legal_version(p_type public.legal_text_type, p_provider public.payment_provider) returns text
language sql stable set search_path = '' as $$
  select version from public.legal_texts
  where type = p_type and published_at <= now() and (not is_placeholder or p_provider = 'dummy')
  order by published_at desc limit 1
$$;

create function private.assert_provider_allowed(p_provider public.payment_provider) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_provider = 'dummy' and not (select allow_test_payments from private.settings) then
    raise exception 'test payments are switched off' using errcode = '42501';
  end if;
end $$;

-- The only place a price is worked out. Result: list, discount and amount, or an error word.
create function private.price_plan(p_plan_slug text, p_code text, p_phone text, p_provider public.payment_provider)
returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_plan public.plans;
  v_code public.discount_codes;
  v_off integer := 0;
begin
  select * into v_plan from public.plans
    where slug = p_plan_slug and active and type = 'online' and price_inr is not null
      and (not is_placeholder or p_provider = 'dummy');
  if not found then return jsonb_build_object('error', 'plan'); end if;

  if nullif(btrim(p_code), '') is not null then
    -- Locked so that two buyers cannot both take the last use.
    select * into v_code from public.discount_codes
      where code = upper(btrim(p_code)) and active
        and (valid_from is null or valid_from <= private.today())
        and (valid_to is null or valid_to >= private.today())
      for update;
    -- An unpaid order holds a use for 30 minutes, except against its own buyer.
    if not found or v_code.usage_limit <= (
      select count(*) from public.checkout_orders o where o.discount_code_id = v_code.id
        and (o.status = 'paid' or (o.created_at > now() - interval '30 minutes' and o.phone is distinct from p_phone)))
    then return jsonb_build_object('error', 'code'); end if;
    -- Providers cannot take a zero payment, so at least one rupee stays.
    v_off := least(coalesce(v_code.amount_off_inr, round(v_plan.price_inr * v_code.percent_off / 100.0)::integer),
      v_plan.price_inr - 1);
  end if;
  return jsonb_build_object('plan_id', v_plan.id, 'list', v_plan.price_inr, 'discount', v_off,
    'amount', v_plan.price_inr - v_off, 'code_id', v_code.id);
end $$;

-- For showing the order summary. Limited, so codes cannot be guessed.
create function public.quote_checkout(p_plan_slug text, p_code text, p_phone text,
  p_provider public.payment_provider, p_client_hash text) returns jsonb
language plpgsql set search_path = '' as $$
begin
  perform private.assert_provider_allowed(p_provider);
  if not private.within_limit('quote:' || p_client_hash, 30) then return jsonb_build_object('error', 'limited'); end if;
  return private.price_plan(p_plan_slug, p_code, p_phone, p_provider) - array['plan_id', 'code_id'];
end $$;

-- Creates an order and its waiver acceptance together, or neither.
create function public.create_checkout_order(
  p_request_id uuid, p_plan_slug text, p_name text, p_email text, p_phone text, p_code text,
  p_accepted boolean, p_waiver_version text, p_terms_version text,
  p_provider public.payment_provider, p_client_hash text, p_user_id uuid default null
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_order public.checkout_orders;
  v_price jsonb;
  v_user public.users;
begin
  perform private.assert_provider_allowed(p_provider);
  if p_accepted is not true
    or p_waiver_version is distinct from private.legal_version('waiver', p_provider)
    or p_terms_version is distinct from private.legal_version('terms', p_provider)
    or p_waiver_version is null or p_terms_version is null
  then return jsonb_build_object('error', 'waiver'); end if;

  select * into v_order from public.checkout_orders where request_id = p_request_id;
  if found then return jsonb_build_object('order_id', v_order.id, 'amount', v_order.amount_inr); end if;

  if p_user_id is not null then
    select * into v_user from public.users where id = p_user_id and role = 'client';
    if not found then return jsonb_build_object('error', 'details'); end if;
  end if;
  if p_request_id is null
    or char_length(btrim(coalesce(p_name, ''))) not between 2 and 80
    or coalesce(p_phone, '') !~ '^\+[1-9][0-9]{7,14}$'
    or coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(p_email) > 254
  then return jsonb_build_object('error', 'details'); end if;
  if not private.within_limit('order:' || p_client_hash, 15) then return jsonb_build_object('error', 'limited'); end if;

  v_price := private.price_plan(p_plan_slug, p_code, p_phone, p_provider);
  if v_price ? 'error' then return v_price; end if;

  insert into public.checkout_orders (request_id, plan_id, user_id, name, email, phone,
      list_price_inr, discount_inr, amount_inr, discount_code_id, provider)
    values (p_request_id, (v_price ->> 'plan_id')::uuid, p_user_id, btrim(p_name), lower(p_email), p_phone,
      (v_price ->> 'list')::integer, (v_price ->> 'discount')::integer, (v_price ->> 'amount')::integer,
      (v_price ->> 'code_id')::uuid, p_provider)
    returning * into v_order;
  insert into public.waiver_acceptances (order_id, name, email, phone, plan_id, waiver_version, terms_version)
    values (v_order.id, v_order.name, v_order.email, v_order.phone, v_order.plan_id, p_waiver_version, p_terms_version);
  return jsonb_build_object('order_id', v_order.id, 'amount', v_order.amount_inr);
end $$;

create function public.set_provider_order(p_order_id uuid, p_provider_order_id text) returns text
language plpgsql set search_path = '' as $$
declare v_id text;
begin
  update public.checkout_orders set provider_order_id = coalesce(provider_order_id, p_provider_order_id)
    where id = p_order_id returning provider_order_id into v_id;
  return v_id;
end $$;

-- Payments -------------------------------------------------------------------
-- Finds the client a paid order belongs to. Contact details typed at checkout are
-- not proof of identity, so an existing login is matched only on the value that
-- login has proved.
create function private.client_for_order(o public.checkout_orders) returns uuid
language plpgsql set search_path = '' as $$
declare v_ids uuid[]; v_new uuid;
begin
  if o.user_id is not null then return o.user_id; end if;
  select array_agg(id) into v_ids from public.users where role = 'client' and auth_user_id is not null
    and ((auth_provider = 'google' and email = o.email) or (auth_provider = 'phone' and phone = o.phone));
  if cardinality(v_ids) = 1 then return v_ids[1]; end if;
  select array_agg(id) into v_ids from public.users
    where role = 'client' and auth_user_id is null and email = o.email and phone = o.phone;
  if cardinality(v_ids) = 1 then return v_ids[1]; end if;
  insert into public.users (name, email, phone) values (o.name, o.email, o.phone) returning id into v_new;
  return v_new;
end $$;

-- Every payment result goes through here, whichever provider sent it. The caller
-- has already checked the provider's signature.
create function public.apply_payment_event(
  p_provider public.payment_provider, p_event_id text, p_type text,
  p_provider_order_id text, p_provider_payment_id text, p_amount_inr integer
) returns text
language plpgsql set search_path = '' as $$
declare
  o public.checkout_orders;
  v_client uuid;
  v_membership uuid;
  v_payment uuid;
  v_plan public.plans;
  v_last public.memberships;
  v_start date;
  v_outcome text := 'applied';
begin
  perform private.assert_provider_allowed(p_provider);
  if p_type not in ('paid', 'failed', 'pending', 'refunded') then
    raise exception 'unknown event type' using errcode = '22023';
  end if;

  select * into o from public.checkout_orders
    where provider = p_provider and provider_order_id = p_provider_order_id for update;
  if not found then raise exception 'unknown order' using errcode = 'P0002'; end if;

  insert into public.payment_events (provider, event_id, order_id, type, outcome)
    values (p_provider, p_event_id, o.id, p_type, 'received') on conflict do nothing;
  if not found then return 'duplicate'; end if;

  if p_amount_inr is distinct from o.amount_inr then
    v_outcome := 'amount_mismatch';

  elsif p_type = 'refunded' then
    update public.payments set status = 'refunded'
      where provider = p_provider and provider_payment_id = p_provider_payment_id
        and order_id = o.id and status = 'paid';
    if not found then v_outcome := 'ignored'; end if;

  elsif p_type in ('failed', 'pending') then
    insert into public.payments as p (order_id, client_id, amount_inr, status, provider, provider_payment_id)
      values (o.id, o.user_id, o.amount_inr, case p_type when 'failed' then 'failed' else 'due' end::public.payment_status,
        p_provider, p_provider_payment_id)
      on conflict (provider, provider_payment_id) do update set status = excluded.status
        where p.status = 'due' and p.order_id = excluded.order_id;
    if not found or o.status = 'paid' then v_outcome := 'ignored';
    else update public.checkout_orders set status = p_type::public.order_status where id = o.id; end if;

  else
    insert into public.payments as p (order_id, client_id, amount_inr, status, provider, provider_payment_id, paid_at)
      values (o.id, o.user_id, o.amount_inr, 'paid', p_provider, p_provider_payment_id, now())
      on conflict (provider, provider_payment_id) do update set status = 'paid', paid_at = now()
        where p.status in ('due', 'failed') and p.order_id = excluded.order_id
      returning id into v_payment;
    if v_payment is null then
      v_outcome := 'ignored';
    elsif o.status = 'paid' then
      -- Paid twice for one order: recorded for a refund, but no second membership.
      v_outcome := 'already_paid';
    else
      -- One at a time per buyer, so two orders cannot create two clients or overlapping dates.
      perform pg_advisory_xact_lock(hashtextextended(coalesce(o.user_id::text, o.email || o.phone), 0));
      v_client := private.client_for_order(o);
      perform 1 from public.users where id = v_client for update;
      select * into v_plan from public.plans where id = o.plan_id;
      select * into v_last from public.memberships
        where client_id = v_client and status <> 'ended' and ends_on >= private.today()
        order by ends_on desc limit 1;
      v_start := coalesce(v_last.ends_on + 1, private.today());
      insert into public.memberships (client_id, plan_id, order_id, trainer_id, starts_on, ends_on)
        values (v_client, o.plan_id, o.id, v_last.trainer_id, v_start,
          private.last_day(v_start, v_plan.duration_months))
        returning id into v_membership;
      update public.payments set client_id = v_client, membership_id = v_membership where id = v_payment;
      update public.payments set client_id = v_client where order_id = o.id and client_id is null;
      update public.checkout_orders set status = 'paid', paid_at = now(), user_id = v_client,
          kind = case when v_last.id is null then 'new' when v_last.plan_id = o.plan_id then 'renewal' else 'upgrade' end::public.order_kind
        where id = o.id;
      update public.waiver_acceptances set payment_id = v_payment,
          user_id = (select id from public.users where id = v_client and auth_user_id is not null)
        where order_id = o.id;
    end if;
  end if;

  update public.payment_events set outcome = v_outcome where provider = p_provider and event_id = p_event_id;
  return v_outcome;
end $$;

-- Login ----------------------------------------------------------------------
-- Connects a login to its paid order or staff account, once. Reads the proved
-- email or phone from the auth tables; the caller supplies nothing. Password
-- sign-ups prove nothing here, even if they are ever switched on.
create function public.claim_account() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_auth uuid := auth.uid();
  v_user public.users;
  v_email text;
  v_phone text;
  v_staff uuid[];
  v_ids uuid[];
begin
  if v_auth is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into v_user from public.users where auth_user_id = v_auth;
  if found then return jsonb_build_object('status', 'linked', 'role', v_user.role); end if;

  select lower(identity_data ->> 'email') into v_email from auth.identities
    where user_id = v_auth and provider = 'google' and identity_data ->> 'email_verified' = 'true' limit 1;
  if auth.jwt() -> 'amr' @> '[{"method": "otp"}]' then
    select '+' || ltrim(phone, '+') into v_phone from auth.users
      where id = v_auth and phone_confirmed_at is not null and phone <> '';
  end if;

  -- Staff accounts come first, so an order placed with a trainer's details cannot block their login.
  select array_agg(id) filter (where role <> 'client'), array_agg(id) into v_staff, v_ids from (
    select id, role from public.users where auth_user_id is null and (email = v_email or phone = v_phone) for update) m;
  v_ids := coalesce(v_staff, v_ids);
  if v_ids is null then
    return jsonb_build_object('status', case when exists (
      select 1 from public.users where email = v_email or phone = v_phone) then 'other_login' else 'none' end);
  end if;
  if cardinality(v_ids) > 1 then return jsonb_build_object('status', 'multiple'); end if;

  update public.users set auth_user_id = v_auth, auth_provider = case when v_email is not null then 'google' else 'phone' end
    where id = v_ids[1] returning * into v_user;
  update public.waiver_acceptances w set user_id = v_user.id from public.checkout_orders o
    where o.id = w.order_id and o.user_id = v_user.id and w.user_id is null and w.payment_id is not null;
  return jsonb_build_object('status', 'linked', 'role', v_user.role);
end $$;

-- Lets the server avoid sending codes to numbers that have no account.
create function public.may_send_code(p_phone text, p_client_hash text) returns boolean
language plpgsql set search_path = '' as $$
begin
  return private.within_limit('code:' || p_client_hash, 10)
    and private.within_limit('code:' || p_phone, 5)
    and exists (select 1 from public.users where phone = p_phone);
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on all functions in schema private to service_role;
grant execute on function private.my_user_id to authenticated;

revoke all on function public.quote_checkout, public.create_checkout_order, public.set_provider_order,
  public.apply_payment_event, public.may_send_code, public.claim_account from public, anon, authenticated;
grant execute on function public.quote_checkout, public.create_checkout_order, public.set_provider_order,
  public.apply_payment_event, public.may_send_code to service_role;
grant execute on function public.claim_account to authenticated;
