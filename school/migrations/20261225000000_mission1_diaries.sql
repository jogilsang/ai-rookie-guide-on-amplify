-- Mission 1: the same diary table five times, each with a different access rule.
-- All rows are fictional practice data.

-- RLS on, grant, no policy
create table public.diary_start (
  id bigint generated always as identity primary key,
  owner_id text not null,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.diary_start enable row level security;
grant select on public.diary_start to authenticated;
insert into public.diary_start (owner_id, author, body) values
  ('seed-mina', 'Mina', 'Therapy on Thursday at 4. Do not tell the team yet.'),
  ('seed-jun', 'Jun', 'Salary talk notes: ask for 8 percent.'),
  ('seed-ara', 'Ara', 'Surprise party for Dad, the 14th.');

-- select using (true)
create table public.diary_using_true (
  id bigint generated always as identity primary key,
  owner_id text not null,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.diary_using_true enable row level security;
grant select on public.diary_using_true to authenticated;
create policy read_all on public.diary_using_true for select to authenticated using (true);
insert into public.diary_using_true (owner_id, author, body) values
  ('seed-mina', 'Mina', 'Therapy on Thursday at 4. Do not tell the team yet.'),
  ('seed-jun', 'Jun', 'Salary talk notes: ask for 8 percent.'),
  ('seed-ara', 'Ara', 'Surprise party for Dad, the 14th.');

-- RLS disabled
create table public.diary_rls_off (
  id bigint generated always as identity primary key,
  owner_id text not null,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.diary_rls_off disable row level security;
grant select on public.diary_rls_off to authenticated;
insert into public.diary_rls_off (owner_id, author, body) values
  ('seed-mina', 'Mina', 'Therapy on Thursday at 4. Do not tell the team yet.'),
  ('seed-jun', 'Jun', 'Salary talk notes: ask for 8 percent.'),
  ('seed-ara', 'Ara', 'Surprise party for Dad, the 14th.');

-- to anon using (true)
create table public.diary_public (
  id bigint generated always as identity primary key,
  owner_id text not null,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.diary_public enable row level security;
grant select on public.diary_public to authenticated;
create policy read_everyone on public.diary_public for select to anon, authenticated using (true);
grant select on public.diary_public to anon;
insert into public.diary_public (owner_id, author, body) values
  ('seed-mina', 'Mina', 'Therapy on Thursday at 4. Do not tell the team yet.'),
  ('seed-jun', 'Jun', 'Salary talk notes: ask for 8 percent.'),
  ('seed-ara', 'Ara', 'Surprise party for Dad, the 14th.');

-- owner policy
create table public.diary_owner (
  id bigint generated always as identity primary key,
  owner_id text not null,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.diary_owner enable row level security;
grant select on public.diary_owner to authenticated;
create policy read_own on public.diary_owner for select to authenticated using ((select auth.uid()) = owner_id);
insert into public.diary_owner (owner_id, author, body) values
  ('seed-mina', 'Mina', 'Therapy on Thursday at 4. Do not tell the team yet.'),
  ('seed-jun', 'Jun', 'Salary talk notes: ask for 8 percent.'),
  ('seed-ara', 'Ara', 'Surprise party for Dad, the 14th.');

-- Gives the signed-in visitor one fixed row per table. Visitors have no insert grant,
-- so nobody can post their own text. Visitor rows older than a day are removed.
create function public.join_course() returns text
language plpgsql security definer set search_path = ''
as $$
declare me text := (select auth.uid());
begin
  if me is null then raise exception 'sign in first'; end if;
  delete from public.diary_start where (owner_id not like 'seed-%' and created_at < now() - interval '1 day') or owner_id = me;
  delete from public.diary_using_true where (owner_id not like 'seed-%' and created_at < now() - interval '1 day') or owner_id = me;
  delete from public.diary_rls_off where (owner_id not like 'seed-%' and created_at < now() - interval '1 day') or owner_id = me;
  delete from public.diary_public where (owner_id not like 'seed-%' and created_at < now() - interval '1 day') or owner_id = me;
  delete from public.diary_owner where (owner_id not like 'seed-%' and created_at < now() - interval '1 day') or owner_id = me;
  insert into public.diary_start (owner_id, author, body) values (me, 'You', 'My locker code is 4182. (practice data)');
  insert into public.diary_using_true (owner_id, author, body) values (me, 'You', 'My locker code is 4182. (practice data)');
  insert into public.diary_rls_off (owner_id, author, body) values (me, 'You', 'My locker code is 4182. (practice data)');
  insert into public.diary_public (owner_id, author, body) values (me, 'You', 'My locker code is 4182. (practice data)');
  insert into public.diary_owner (owner_id, author, body) values (me, 'You', 'My locker code is 4182. (practice data)');
  return me;
end $$;
revoke execute on function public.join_course() from public, anon;
grant execute on function public.join_course() to authenticated;
