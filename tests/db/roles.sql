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
create table auth.users (id uuid primary key default gen_random_uuid(), email text, phone text unique, phone_confirmed_at timestamptz);
create table auth.identities (user_id uuid references auth.users (id) on delete cascade, provider text, identity_data jsonb, unique (user_id, provider));
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
