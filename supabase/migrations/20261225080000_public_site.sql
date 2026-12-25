-- Public website: facts, plans, FAQs, trainers, legal texts and leads.
-- is_placeholder marks anything LMF has not confirmed. The site never shows
-- those rows in production.

create type public.lead_source as enum ('form', 'chat', 'coach_first');
create type public.lead_status as enum ('new', 'contacted', 'trial', 'joined', 'lapsed');
create type public.plan_type as enum ('online', 'gym');
create type public.legal_text_type as enum ('waiver', 'terms');

create table public.site_facts (
  key text primary key,
  value text not null,
  is_placeholder boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  area text not null,
  address text,
  postal_code text,
  city text not null default 'Bengaluru',
  maps_query text not null,
  opens_at time,
  closes_at time,
  phone text,
  is_flagship boolean not null default false,
  active boolean not null default true,
  sort smallint not null default 0,
  is_placeholder boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  type public.plan_type not null,
  program_slug text,
  name text not null,
  duration_months smallint not null check (duration_months between 1 and 24),
  price_inr integer check (price_inr > 0),
  inclusions text[] not null default '{}',
  highlight text,
  active boolean not null default true,
  sort smallint not null default 0,
  is_placeholder boolean not null default true,
  updated_at timestamptz not null default now(),
  check ((type = 'online') = (program_slug is not null))
);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  section text not null,
  question text not null,
  answer text not null,
  active boolean not null default true,
  sort smallint not null default 0,
  is_placeholder boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (section, question)
);

create table public.trainers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique,
  slug text not null unique,
  display_name text not null,
  title text not null,
  branch_id uuid references public.branches (id),
  years_experience text,
  specialisms text[] not null default '{}',
  program_slugs text[] not null default '{}',
  bio text,
  photo_path text,
  is_manager boolean not null default false,
  whatsapp_number text,
  capacity smallint check (capacity >= 0),
  active boolean not null default true,
  sort smallint not null default 0,
  is_placeholder boolean not null default true,
  updated_at timestamptz not null default now()
);
create index trainers_branch_id_idx on public.trainers (branch_id);

-- Exact wording shown to buyers. A published version never changes; add a new one.
create table public.legal_texts (
  id uuid primary key default gen_random_uuid(),
  type public.legal_text_type not null,
  version text not null,
  title text not null,
  body text not null,
  consent_label text,
  published_at timestamptz not null default now(),
  unique (type, version)
);

create function public.block_legal_text_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'published legal texts cannot be changed; add a new version';
end $$;
create trigger legal_texts_immutable before update or delete on public.legal_texts
  for each row execute function public.block_legal_text_change();

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  name text not null,
  phone text not null,
  email text,
  source public.lead_source not null,
  status public.lead_status not null default 'new',
  interest public.plan_type,
  program_slug text,
  branch_slug text,
  goal text,
  preferred_time text,
  message text,
  contact_consent_at timestamptz not null,
  notes text,
  created_at timestamptz not null default now()
);
create index leads_created_at_idx on public.leads (created_at desc);
create index leads_phone_created_at_idx on public.leads (phone, created_at desc);

-- One row per hashed visitor address and hour. No raw addresses are kept.
create table public.lead_throttle (
  client_hash text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (client_hash, window_start)
);

-- Access: visitors read active public rows and nothing else.
alter table public.site_facts enable row level security;
alter table public.branches enable row level security;
alter table public.plans enable row level security;
alter table public.faqs enable row level security;
alter table public.trainers enable row level security;
alter table public.legal_texts enable row level security;
alter table public.leads enable row level security;
alter table public.lead_throttle enable row level security;

revoke all on public.site_facts, public.branches, public.plans, public.faqs,
  public.trainers, public.legal_texts, public.leads, public.lead_throttle
  from anon, authenticated;

grant select on public.site_facts, public.branches, public.plans, public.faqs, public.legal_texts
  to anon, authenticated;
-- Trainers' WhatsApp numbers, capacity and account links stay private.
grant select (id, slug, display_name, title, branch_id, years_experience, specialisms,
  program_slugs, bio, photo_path, is_manager, active, sort, is_placeholder)
  on public.trainers to anon, authenticated;

create policy "Anyone can read site facts" on public.site_facts for select to anon, authenticated using (true);
create policy "Anyone can read active branches" on public.branches for select to anon, authenticated using (active);
create policy "Anyone can read active plans" on public.plans for select to anon, authenticated using (active);
create policy "Anyone can read active FAQs" on public.faqs for select to anon, authenticated using (active);
create policy "Anyone can read active trainers" on public.trainers for select to anon, authenticated using (active);
create policy "Anyone can read published legal texts" on public.legal_texts for select to anon, authenticated using (published_at <= now());

-- The only way for a visitor to create a lead. Returns nothing about other leads.
-- Result: 'saved', 'duplicate' (same request sent twice) or 'limited'.
create function public.submit_lead(
  p_request_id uuid,
  p_name text,
  p_phone text,
  p_source public.lead_source,
  p_contact_consent boolean,
  p_client_hash text,
  p_email text default null,
  p_interest public.plan_type default null,
  p_program_slug text default null,
  p_branch_slug text default null,
  p_goal text default null,
  p_preferred_time text default null,
  p_message text default null
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_hits integer;
begin
  if p_contact_consent is not true then raise exception 'consent required' using errcode = '22023'; end if;
  if p_request_id is null
    or char_length(btrim(coalesce(p_name, ''))) not between 2 and 80
    or coalesce(p_phone, '') !~ '^\+[1-9][0-9]{7,14}$'
    or char_length(coalesce(p_client_hash, '')) not between 16 and 128
    or char_length(p_email) > 254
    or (p_email is not null and p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
    or greatest(char_length(p_program_slug), char_length(p_branch_slug),
        char_length(p_goal), char_length(p_preferred_time)) > 80
    or char_length(p_message) > 1000
  then raise exception 'invalid lead' using errcode = '22023'; end if;

  if exists (select 1 from public.leads where request_id = p_request_id) then
    return 'duplicate';
  end if;

  delete from public.lead_throttle where window_start < now() - interval '1 day';
  insert into public.lead_throttle as t (client_hash, window_start)
    values (p_client_hash, date_trunc('hour', now()))
    on conflict (client_hash, window_start) do update set hits = t.hits + 1
    returning hits into v_hits;
  if v_hits > 10 or (select count(*) from public.leads
      where phone = p_phone and created_at > now() - interval '1 hour') >= 3 then
    return 'limited';
  end if;

  insert into public.leads (request_id, name, phone, email, source, interest, program_slug,
      branch_slug, goal, preferred_time, message, contact_consent_at)
    values (p_request_id, btrim(p_name), p_phone, p_email, p_source, p_interest, p_program_slug,
      p_branch_slug, p_goal, p_preferred_time, p_message, now())
    on conflict (request_id) do nothing;
  return case when found then 'saved' else 'duplicate' end;
end $$;

revoke all on function public.submit_lead from public;
grant execute on function public.submit_lead to anon, authenticated;
revoke all on function public.block_legal_text_change from public, anon, authenticated;
