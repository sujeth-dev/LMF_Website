-- Roles Supabase provides, for a plain Postgres.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;
-- The strict case each way: visitors get everything by default, so migrations must
-- take it back, and the server gets nothing, so migrations must grant what it needs.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;

-- The parts of Supabase Auth the migrations use.
create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz, phone text unique, phone_confirmed_at timestamptz);
create table auth.identities (user_id uuid references auth.users (id) on delete cascade, provider text, identity_data jsonb, unique (user_id, provider));
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;

-- The parts of Supabase Storage the migrations use.
create schema storage;
grant usage on schema storage to authenticated, service_role;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text, unique (bucket_id, name));
alter table storage.objects enable row level security;
grant all on storage.objects to authenticated, service_role;
