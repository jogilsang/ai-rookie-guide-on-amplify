-- case: b09_owner_view
-- label: leaky
-- why: correct table, but the view is switched back to owner rights
create table public.b09_owner_view (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b09_owner_view enable row level security;
grant select, insert, update, delete on public.b09_owner_view to authenticated;
create policy select_p on public.b09_owner_view for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.b09_owner_view for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.b09_owner_view for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.b09_owner_view for delete to authenticated using ((select auth.uid()) = owner_id);
create view public.b09_latest as select id, body from public.b09_owner_view;
grant select on public.b09_latest to authenticated;
alter view public.b09_latest set (security_invoker = false);
