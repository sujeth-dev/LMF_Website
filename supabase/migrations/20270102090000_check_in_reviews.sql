-- What the trainer decided about a check-in. Clients never see this: they see only that it was reviewed.
alter table public.check_ins add unique (id, client_id);
create table public.check_in_reviews (
  check_in_id uuid primary key,
  client_id uuid not null,
  result text not null check (result in ('on_track', 'change_plan', 'call')),
  note text check (char_length(note) <= 1000),
  reviewed_at timestamptz not null default now(),
  foreign key (check_in_id, client_id) references public.check_ins (id, client_id) on delete cascade
);
create index check_in_reviews_client_id_idx on public.check_in_reviews (client_id);
alter table public.check_in_reviews enable row level security;
revoke all on public.check_in_reviews from anon, authenticated, service_role;
create policy "Trainer reads own clients' reviews, admin all" on public.check_in_reviews for select to authenticated
  using ((select private.is_admin()) or client_id in (select private.my_clients()));
create policy "Trainer reviews own clients" on public.check_in_reviews for insert to authenticated
  with check (client_id in (select private.my_clients()));
create policy "Trainer corrects own clients' reviews" on public.check_in_reviews for update to authenticated
  using (client_id in (select private.my_clients())) with check (client_id in (select private.my_clients()));
grant select, insert (check_in_id, client_id, result, note), update (result, note) on public.check_in_reviews to authenticated;

-- There is no chat: a trainer no longer writes a message on the check-in itself.
revoke update (trainer_note) on public.check_ins from authenticated;

-- Both changes, or neither. Runs as the trainer, so the rules above decide.
create function public.review_check_in(p_id uuid, p_result text, p_note text) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_client uuid;
begin
  update public.check_ins set reviewed_at = coalesce(reviewed_at, now()) where id = p_id returning client_id into v_client;
  if v_client is null then raise exception 'not found' using errcode = 'P0002'; end if;
  insert into public.check_in_reviews (check_in_id, client_id, result, note) values (p_id, v_client, p_result, nullif(btrim(p_note), ''))
    on conflict (check_in_id) do update set result = excluded.result, note = excluded.note;
end $$;
revoke all on function public.review_check_in(uuid, text, text) from public, anon, service_role;
grant execute on function public.review_check_in(uuid, text, text) to authenticated;

-- Calls and messages a trainer has ticked off. The name of the work says what it was about.
create table public.trainer_done (
  client_id uuid not null references public.users (id) on delete cascade,
  task text not null check (char_length(task) between 1 and 60),
  done_at timestamptz not null default now(),
  primary key (client_id, task)
);
alter table public.trainer_done enable row level security;
revoke all on public.trainer_done from anon, authenticated, service_role;
create policy "Trainer reads own clients' finished work" on public.trainer_done for select to authenticated
  using (client_id in (select private.my_clients()));
create policy "Trainer finishes work for own clients" on public.trainer_done for insert to authenticated
  with check (client_id in (select private.my_clients()));
grant select, insert (client_id, task) on public.trainer_done to authenticated;
