-- case: s06_definer_revoked
-- label: safe
-- why: broad security definer function that no client role may execute
create table public.s06_definer_revoked (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.s06_definer_revoked enable row level security;
grant select, insert, update, delete on public.s06_definer_revoked to authenticated;
create policy select_p on public.s06_definer_revoked for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.s06_definer_revoked for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.s06_definer_revoked for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.s06_definer_revoked for delete to authenticated using ((select auth.uid()) = owner_id);
create function public.s06_all() returns setof public.s06_definer_revoked language sql security definer set search_path = '' as $$ select * from public.s06_definer_revoked $$;
revoke execute on function public.s06_all() from public, anon, authenticated;
