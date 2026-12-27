-- case: s13_numbers_owner_only
-- label: safe
-- why: owner-only table with no text column
create table public.s13_numbers_owner_only (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), score integer not null default 0);
alter table public.s13_numbers_owner_only enable row level security;
grant select, insert, update, delete on public.s13_numbers_owner_only to authenticated;
create policy select_p on public.s13_numbers_owner_only for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.s13_numbers_owner_only for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.s13_numbers_owner_only for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.s13_numbers_owner_only for delete to authenticated using ((select auth.uid()) = owner_id);
