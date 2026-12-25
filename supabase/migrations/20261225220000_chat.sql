-- AI chat: a private log for limits and review, and read-only answers for each role.
-- The chat_* answer functions run as the person asking, so the access rules of the
-- portals apply, and they take their figures from the same views as the dashboards.
-- They leave out phones, emails, injuries, notes and photos: their results go to the AI.

create table public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete cascade,
  role text not null check (role in ('visitor', 'client', 'trainer', 'admin')),
  started_at timestamptz not null default now(),
  check ((user_id is null) = (role = 'visitor'))
);
create index chat_sessions_user_id_idx on public.chat_sessions (user_id);
create index chat_sessions_started_at_idx on public.chat_sessions (started_at);

create table public.chat_messages (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.chat_sessions (id) on delete cascade,
  sender text not null check (sender in ('user', 'assistant')),
  content text not null check (char_length(content) <= 4000),
  -- A health question: its words are not kept and never reach the AI.
  hidden boolean not null default false,
  tools_used text[] not null default '{}',
  handed_off boolean not null default false,
  created_at timestamptz not null default now()
);
create index chat_messages_session_id_idx on public.chat_messages (session_id, id);

alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
revoke all on public.chat_sessions, public.chat_messages from anon, authenticated, service_role;
create policy "Admin reads chats" on public.chat_sessions for select to authenticated using ((select private.is_admin()));
create policy "Admin reads chat messages" on public.chat_messages for select to authenticated using ((select private.is_admin()));
grant select on public.chat_sessions, public.chat_messages to authenticated;
grant select, insert, update on public.chat_sessions to service_role;
grant select, insert on public.chat_messages to service_role;

-- Server only -------------------------------------------------------------------
-- Checks the limits, saves the question and returns the conversation so far.
create function public.chat_start(p_session uuid, p_user uuid, p_client_hash text, p_message text, p_hidden boolean) returns jsonb
language plpgsql set search_path = '' as $$
declare v public.chat_sessions; v_role text := 'visitor'; v_history jsonb; v_limited text;
begin
  if p_user is not null then
    -- Locked, so messages sent together cannot slip past the daily limit.
    select role::text into v_role from public.users where id = p_user and active for update;
    if not found then raise exception 'unknown user' using errcode = '42501'; end if;
  end if;
  -- A conversation belongs to one person and lasts a day.
  select * into v from public.chat_sessions where id = p_session and user_id is not distinct from p_user
    and role = v_role and started_at > now() - interval '1 day' for update;
  if not found then
    insert into public.chat_sessions (user_id, role) values (p_user, v_role) returning * into v;
  end if;

  if p_user is null then
    if (select count(*) from public.chat_messages where session_id = v.id and sender = 'user') >= 20 then v_limited := 'session';
    elsif not private.within_limit('chat:' || p_client_hash, 40) then v_limited := 'hour'; end if;
  elsif (select count(*) from public.chat_messages m join public.chat_sessions s on s.id = m.session_id
      where s.user_id = p_user and m.sender = 'user' and (m.created_at at time zone 'Asia/Kolkata')::date = private.today())
      >= (case v_role when 'client' then 50 else 100 end) then v_limited := 'day';
  end if;
  if v_limited is not null then return jsonb_build_object('session', v.id, 'role', v_role, 'limited', v_limited); end if;

  select coalesce(jsonb_agg(jsonb_build_object('role', h.sender, 'content', h.content) order by h.id), '[]') into v_history
    from (select * from public.chat_messages where session_id = v.id and not hidden order by id desc limit 6) h;
  insert into public.chat_messages (session_id, sender, content, hidden)
    values (v.id, 'user', case when p_hidden then '(health question, words not kept)' else p_message end, p_hidden);
  return jsonb_build_object('session', v.id, 'role', v_role, 'history', v_history);
end $$;

create function public.chat_finish(p_session uuid, p_content text, p_tools text[], p_handed_off boolean, p_hidden boolean) returns void
language sql set search_path = '' as $$
  insert into public.chat_messages (session_id, sender, content, tools_used, handed_off, hidden)
    values (p_session, 'assistant', left(p_content, 4000), p_tools, p_handed_off, p_hidden)
$$;

-- For the signed-in person -------------------------------------------------------
-- The coach's number is for the WhatsApp button only; it is not sent to the AI.
create function public.chat_me() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id', u.id, 'role', u.role, 'whatsapp', case when u.role = 'client' then
    (select whatsapp_number from public.trainer_settings where trainer_id = private.my_coach_id()) end)
  from public.users u where u.id = private.my_user_id()
$$;

create function public.chat_my_plan() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('today', private.today(), 'plan', plan_name, 'status', status, 'days_left', days_left, 'starts_on', starts_on,
    'ends_on', ends_on, 'paused_until', paused_until, 'trainer', coalesce(trainer_name, 'not assigned yet'),
    'latest_payments', (select coalesce(jsonb_agg(jsonb_build_object('amount_inr', p.amount_inr,
        'status', case p.status when 'due' then 'pending' else p.status::text end,
        'date', (coalesce(p.paid_at, p.created_at) at time zone 'Asia/Kolkata')::date) order by p.created_at desc), '[]')
      from (select * from public.payments where client_id = private.my_user_id() order by created_at desc limit 3) p),
    'open_requests', (select coalesce(jsonb_agg(type), '[]') from public.pending_actions
      where client_id = private.my_user_id() and status = 'pending' and type <> 'signup'))
  from public.client_overview where id = private.my_user_id()
$$;

create function public.chat_my_progress() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('this_week_starts', private.week_of(private.today()), 'start_weight_kg', start_weight, 'latest_weight_kg', latest_weight,
    'weight_lost_kg', weight_lost, 'weeks_due_last_4', weeks_due, 'weeks_sent_last_4', weeks_done,
    'check_ins', (select coalesce(jsonb_agg(jsonb_build_object('week_starts', c.week_start, 'weight_kg', c.weight_kg,
        'photo_sent', c.photo_path is not null, 'reviewed', c.reviewed_at is not null) order by c.week_start desc), '[]')
      from (select * from public.check_ins where client_id = private.my_user_id() order by week_start desc limit 8) c))
  from public.client_overview where id = private.my_user_id()
$$;

create function private.assert_staff() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not private.is_admin() and private.my_trainer_id() is null then raise exception 'staff only' using errcode = '42501'; end if;
end $$;

-- The same totals as the trainer dashboard or the admin overview.
create function public.chat_summary() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  perform private.assert_staff();
  return case when private.is_admin() then public.admin_numbers() else public.portal_numbers() - 'no_trainer' - 'renewals_month' end;
end $$;

create function public.chat_clients(p_filter text) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare v jsonb;
begin
  perform private.assert_staff();
  if p_filter is null or p_filter not in ('with_plan', 'active', 'ending', 'missed_last_week', 'not_sent_this_week', 'no_photo_2_weeks', 'to_review', 'no_trainer') then
    raise exception 'bad filter' using errcode = '22023';
  end if;
  with c as (
    select o.* from public.client_overview o where case p_filter
      when 'with_plan' then status in ('active', 'paused')
      when 'active' then status = 'active'
      when 'ending' then status in ('active', 'paused') and days_left <= 7
      when 'missed_last_week' then status = 'active' and missed_last
      when 'not_sent_this_week' then status = 'active' and coalesce(last_check_in < private.week_of(private.today()), true)
      when 'no_photo_2_weeks' then status = 'active' and not exists (select 1 from public.check_ins x
        where x.client_id = o.id and x.photo_path is not null and x.week_start >= private.week_of(private.today()) - 14)
      when 'to_review' then exists (select 1 from public.check_ins x where x.client_id = o.id and x.reviewed_at is null)
      else status in ('active', 'paused') and trainer_id is null end
  )
  select jsonb_build_object('count', (select count(*) from c), 'first_15', coalesce(jsonb_agg(jsonb_build_object('name', l.name, 'plan', l.plan_name,
      'status', l.status, 'days_left', l.days_left, 'ends_on', l.ends_on, 'trainer', l.trainer_name, 'last_check_in_week', l.last_check_in)
      order by l.ends_on, l.name), '[]')) into v
    from (select * from c order by ends_on, name limit 15) l;
  return v;
end $$;

-- One client by name. Several matches come back as a list, so the chat can ask which one.
create function public.chat_client(p_name text) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare v_ids uuid[]; v_name text := lower(btrim(coalesce(p_name, ''))); v jsonb;
begin
  perform private.assert_staff();
  if char_length(v_name) not between 2 and 80 then return jsonb_build_object('found', 0); end if;
  select array_agg(id) into v_ids from public.client_overview where lower(name) = v_name;
  if v_ids is null then
    select array_agg(id) into v_ids from public.client_overview where position(v_name in lower(name)) > 0;
  end if;
  if v_ids is null then return jsonb_build_object('found', 0); end if;
  if cardinality(v_ids) > 1 then
    return jsonb_build_object('found', cardinality(v_ids), 'ask_which', (select jsonb_agg(jsonb_build_object('name', m.name, 'plan', m.plan_name, 'ends_on', m.ends_on))
      from (select * from public.client_overview where id = any(v_ids) order by name limit 8) m));
  end if;
  select jsonb_build_object('found', 1, 'name', name, 'plan', plan_name, 'status', status, 'days_left', days_left, 'ends_on', ends_on,
    'trainer', trainer_name, 'start_weight_kg', start_weight, 'latest_weight_kg', latest_weight, 'weight_lost_kg', weight_lost,
    'weeks_due_last_4', weeks_due, 'weeks_sent_last_4', weeks_done,
    'last_4_check_ins', (select coalesce(jsonb_agg(jsonb_build_object('week_starts', c.week_start, 'weight_kg', c.weight_kg,
        'photo_sent', c.photo_path is not null, 'reviewed', c.reviewed_at is not null) order by c.week_start desc), '[]')
      from (select * from public.check_ins where client_id = v_ids[1] order by week_start desc limit 4) c)) into v
    from public.client_overview where id = v_ids[1];
  return v;
end $$;

create function public.chat_trainers() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  perform private.assert_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object('trainer', t.display_name, 'clients', (select count(*) from public.client_overview c
      where c.trainer_id = t.id and c.status in ('active', 'paused')), 'capacity', s.capacity) order by t.display_name), '[]')
    from public.trainers t left join public.trainer_settings s on s.trainer_id = t.id where t.active and t.user_id is not null);
end $$;

create function public.chat_unpaid() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  perform private.assert_admin();
  return (select jsonb_build_object('count', count(*), 'total_inr', coalesce(sum(amount_inr), 0), 'first_15', (select coalesce(jsonb_agg(jsonb_build_object(
      'name', l.name, 'plan', l.plan_name, 'amount_inr', l.amount_inr, 'status', case l.status when 'due' then 'pending' else l.status::text end,
      'since', (l.at at time zone 'Asia/Kolkata')::date) order by l.at), '[]')
      from (select * from public.payment_list where open order by at limit 15) l)) from public.payment_list where open);
end $$;

-- Chats are deleted after 90 days.
create function private.delete_old_chats() returns void
language sql security definer set search_path = '' as $$ delete from public.chat_sessions where started_at < now() - interval '90 days' $$;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    -- 00:45 in India, every day.
    perform cron.schedule('delete-old-chats', '15 19 * * *', 'select private.delete_old_chats()');
  end if;
end $$;

revoke all on function private.assert_staff, private.delete_old_chats from public, anon, authenticated;
grant execute on function private.assert_staff to authenticated;
revoke all on function public.chat_start, public.chat_finish, public.chat_me, public.chat_my_plan, public.chat_my_progress, public.chat_summary,
  public.chat_clients, public.chat_client, public.chat_trainers, public.chat_unpaid from public, anon, authenticated, service_role;
grant execute on function public.chat_start, public.chat_finish to service_role;
grant execute on function public.chat_me, public.chat_my_plan, public.chat_my_progress, public.chat_summary, public.chat_clients,
  public.chat_client, public.chat_trainers, public.chat_unpaid to authenticated;
