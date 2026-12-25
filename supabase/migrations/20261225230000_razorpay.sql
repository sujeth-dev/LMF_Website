-- Phase 5: Razorpay. Its test mode is a provider of its own, so test records can
-- never be mistaken for real ones, and the switch for test payments covers both.
alter type public.payment_provider add value 'razorpay_test';

-- Only 'razorpay' is real money. Everything else is a test: it needs the switch, and may use unconfirmed prices and terms.
create or replace function private.legal_version(p_type public.legal_text_type, p_provider public.payment_provider) returns text
language sql stable set search_path = '' as $$
  select version from public.legal_texts
  where type = p_type and published_at <= now() and (not is_placeholder or p_provider <> 'razorpay')
  order by published_at desc limit 1
$$;

create or replace function private.assert_provider_allowed(p_provider public.payment_provider) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_provider <> 'razorpay' and not (select allow_test_payments from private.settings) then
    raise exception 'test payments are switched off' using errcode = '42501';
  end if;
end $$;

create or replace function private.price_plan(p_plan_slug text, p_code text, p_phone text, p_provider public.payment_provider)
returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_plan public.plans;
  v_code public.discount_codes;
  v_off integer := 0;
begin
  select * into v_plan from public.plans
    where slug = p_plan_slug and active and type = 'online' and price_inr is not null
      and (not is_placeholder or p_provider <> 'razorpay');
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

-- Same as before, plus the check for a refund that arrives first.
create or replace function public.apply_payment_event(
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
    -- A refund reported before its payment is refused, so that the provider sends it again later.
    if not exists (select 1 from public.payments where provider = p_provider and provider_payment_id = p_provider_payment_id) then
      raise exception 'refund before payment' using errcode = 'P0001';
    end if;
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
