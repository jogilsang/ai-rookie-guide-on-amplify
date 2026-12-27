-- case: b03_anon_read
-- label: leaky
-- why: visitors without an account read private rows
create table public.b03_anon_read (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b03_anon_read enable row level security;
grant select, insert, update, delete on public.b03_anon_read to authenticated;
grant select on public.b03_anon_read to anon;
create policy select_p on public.b03_anon_read for select to anon, authenticated using (true);
