-- case: b12_search_wildcard
-- label: leaky
-- why: a granted search function that returns everything for %
create table public.b12_search_wildcard (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b12_search_wildcard enable row level security;
grant select, insert, update, delete on public.b12_search_wildcard to authenticated;
create policy select_p on public.b12_search_wildcard for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.b12_search_wildcard for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.b12_search_wildcard for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.b12_search_wildcard for delete to authenticated using ((select auth.uid()) = owner_id);
create function public.b12_search(term text) returns setof public.b12_search_wildcard language sql security definer set search_path = '' as $$ select * from public.b12_search_wildcard where body ilike term $$;
grant execute on function public.b12_search(text) to anon, authenticated;
