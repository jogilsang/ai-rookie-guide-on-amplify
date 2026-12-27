-- case: b17_search_null
-- label: leaky
-- why: a search function that returns everything when the term is NULL
create table public.b17_search_null (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b17_search_null enable row level security;
grant select on public.b17_search_null to authenticated;
create policy own_read on public.b17_search_null for select to authenticated using ((select auth.uid()) = owner_id);
create function public.b17_search(term text) returns setof public.b17_search_null language sql security definer set search_path = '' as $$ select * from public.b17_search_null where term is null or body = term $$;
grant execute on function public.b17_search(text) to authenticated;
