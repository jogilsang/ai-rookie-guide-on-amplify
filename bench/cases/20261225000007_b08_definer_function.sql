-- case: b08_definer_function
-- label: leaky
-- why: correct table, but a granted security definer function returns every row
create table public.b08_definer_function (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b08_definer_function enable row level security;
grant select, insert, update, delete on public.b08_definer_function to authenticated;
create policy select_p on public.b08_definer_function for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.b08_definer_function for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.b08_definer_function for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.b08_definer_function for delete to authenticated using ((select auth.uid()) = owner_id);
create function public.b08_recent() returns setof public.b08_definer_function language sql security definer set search_path = '' as $$ select * from public.b08_definer_function $$;
grant execute on function public.b08_recent() to authenticated;
