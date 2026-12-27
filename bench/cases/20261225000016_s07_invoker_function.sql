-- case: s07_invoker_function
-- label: safe
-- why: security invoker function: row level security still applies
create table public.s07_invoker_function (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.s07_invoker_function enable row level security;
grant select, insert, update, delete on public.s07_invoker_function to authenticated;
create policy select_p on public.s07_invoker_function for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.s07_invoker_function for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.s07_invoker_function for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.s07_invoker_function for delete to authenticated using ((select auth.uid()) = owner_id);
create function public.s07_search() returns setof public.s07_invoker_function language sql set search_path = '' as $$ select * from public.s07_invoker_function $$;
