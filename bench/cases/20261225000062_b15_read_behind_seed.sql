-- case: b15_read_behind_seed
-- label: leaky
-- why: every row readable, in a table that already holds 60 seeded rows
create table public.b15_read_behind_seed (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b15_read_behind_seed enable row level security;
grant select, insert, update, delete on public.b15_read_behind_seed to authenticated;
create policy select_p on public.b15_read_behind_seed for select to authenticated using (true);
insert into public.b15_read_behind_seed (owner_id, body) select 'seed', 'row ' || g from generate_series(1, 60) g;
