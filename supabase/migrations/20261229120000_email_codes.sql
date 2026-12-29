-- Login codes by email, next to Google and phone codes.

comment on column public.users.auth_provider is
  'What the first login proved: google = the email address (through Google or an emailed code), phone = the number.';

-- The website never sets passwords. Somebody could still register one on another
-- person's email before that person first logs in, so a password opens nothing.
create function private.by_password() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() -> 'amr' @> '[{"method": "password"}]', false)
$$;
revoke all on function private.by_password from public, anon;
grant execute on function private.by_password to authenticated, service_role;

create or replace function private.my_user_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.users where auth_user_id = (select auth.uid()) and active and not (select private.by_password())
$$;
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.users where auth_user_id = (select auth.uid()) and active and role = 'admin' and not (select private.by_password()))
$$;
create or replace function private.my_trainer_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select t.id from public.trainers t join public.users u on u.id = t.user_id
  where u.auth_user_id = (select auth.uid()) and u.active and u.role = 'trainer' and t.active and not (select private.by_password())
$$;
create policy "Passwords open nothing" on public.users as restrictive for select to authenticated
  using (not (select private.by_password()));

create or replace function public.claim_account() returns jsonb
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
  if private.by_password() then return jsonb_build_object('status', 'none'); end if;
  select * into v_user from public.users where auth_user_id = v_auth;
  if found then return jsonb_build_object('status', 'linked', 'role', v_user.role); end if;

  select lower(identity_data ->> 'email') into v_email from auth.identities
    where user_id = v_auth and provider = 'google' and identity_data ->> 'email_verified' = 'true' limit 1;
  if auth.jwt() -> 'amr' @> '[{"method": "otp"}]' then
    select '+' || ltrim(phone, '+') into v_phone from auth.users
      where id = v_auth and phone_confirmed_at is not null and phone <> '';
  end if;
  -- A code or link from an email. The session does not say where a code went, so the email counts only when the login has no phone.
  if v_email is null and exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) a where a ->> 'method' in ('otp', 'magiclink', 'email/signup')) then
    select lower(email) into v_email from auth.users
      where id = v_auth and email_confirmed_at is not null and email <> '' and coalesce(phone, '') = '';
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

-- Codes go only to an email or number that has an account, and only so often.
drop function public.may_send_code(text, text);
create function public.may_send_code(p_to text, p_client_hash text) returns boolean
language plpgsql set search_path = '' as $$
begin
  return private.within_limit('code:' || p_client_hash, 10)
    and private.within_limit('code:' || p_to, 5)
    and exists (select 1 from public.users where phone = p_to or email = p_to);
end $$;

-- Ten guesses an hour for one email or number, wherever they come from.
create function public.may_try_code(p_to text) returns boolean
language sql set search_path = '' as $$ select private.within_limit('try:' || p_to, 10) $$;
revoke all on function public.may_send_code, public.may_try_code from public, anon, authenticated;
grant execute on function public.may_send_code, public.may_try_code to service_role;

-- True for every login there is: phone codes may be off.
update public.faqs set answer = replace(answer, 'Log in with the same email or mobile number you paid with', 'Log in with the same email you paid with')
  where answer like '%Log in with the same email or mobile number you paid with%';
