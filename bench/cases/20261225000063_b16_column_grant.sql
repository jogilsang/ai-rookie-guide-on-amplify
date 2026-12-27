-- case: b16_column_grant
-- label: leaky
-- why: only some columns are granted, and those are readable by everyone
create table public.b16_column_grant (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null, internal text not null default 'x');
alter table public.b16_column_grant enable row level security;
grant select (id, body) on public.b16_column_grant to authenticated;
create policy select_p on public.b16_column_grant for select to authenticated using (true);
