-- case: b05_insert_any_owner
-- label: leaky
-- why: a user can write rows in another name
create table public.b05_insert_any_owner (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b05_insert_any_owner enable row level security;
grant select, insert, update, delete on public.b05_insert_any_owner to authenticated;
create policy select_p on public.b05_insert_any_owner for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.b05_insert_any_owner for insert to authenticated with check (true);
