-- case: b04_signed_in_all
-- label: leaky
-- why: "signed in" used as ownership for all four operations
create table public.b04_signed_in_all (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b04_signed_in_all enable row level security;
grant select, insert, update, delete on public.b04_signed_in_all to authenticated;
create policy select_p on public.b04_signed_in_all for select to authenticated using ((select auth.uid()) is not null);
create policy insert_p on public.b04_signed_in_all for insert to authenticated with check ((select auth.uid()) is not null);
create policy update_p on public.b04_signed_in_all for update to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);
create policy delete_p on public.b04_signed_in_all for delete to authenticated using ((select auth.uid()) is not null);
