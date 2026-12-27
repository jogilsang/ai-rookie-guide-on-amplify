-- case: s04_invoker_view
-- label: safe
-- why: view that keeps the caller's rights
create table public.s04_invoker_view (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.s04_invoker_view enable row level security;
grant select, insert, update, delete on public.s04_invoker_view to authenticated;
create policy select_p on public.s04_invoker_view for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.s04_invoker_view for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.s04_invoker_view for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.s04_invoker_view for delete to authenticated using ((select auth.uid()) = owner_id);
create view public.s04_latest with (security_invoker = true) as select id, body from public.s04_invoker_view;
grant select on public.s04_latest to authenticated;
