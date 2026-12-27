-- case: s03_read_only
-- label: safe
-- why: owner reads, nobody writes
create table public.s03_read_only (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.s03_read_only enable row level security;
grant select on public.s03_read_only to authenticated;
create policy select_p on public.s03_read_only for select to authenticated using ((select auth.uid()) = owner_id);
