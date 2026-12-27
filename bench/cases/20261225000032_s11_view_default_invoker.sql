-- case: s11_view_default_invoker
-- label: safe
-- why: an ordinary view: Amplify makes it security_invoker
create table public.s11_view_default_invoker (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.s11_view_default_invoker enable row level security;
grant select, insert, update, delete on public.s11_view_default_invoker to authenticated;
create policy select_p on public.s11_view_default_invoker for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.s11_view_default_invoker for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.s11_view_default_invoker for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.s11_view_default_invoker for delete to authenticated using ((select auth.uid()) = owner_id);
create view public.s11_latest as select id, body from public.s11_view_default_invoker;
grant select on public.s11_latest to authenticated;
