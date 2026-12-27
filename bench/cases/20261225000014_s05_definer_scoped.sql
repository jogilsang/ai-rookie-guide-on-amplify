-- case: s05_definer_scoped
-- label: safe
-- why: security definer function that filters by the caller
create table public.s05_definer_scoped (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.s05_definer_scoped enable row level security;
grant select, insert, update, delete on public.s05_definer_scoped to authenticated;
create policy select_p on public.s05_definer_scoped for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.s05_definer_scoped for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.s05_definer_scoped for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.s05_definer_scoped for delete to authenticated using ((select auth.uid()) = owner_id);
create function public.s05_mine() returns setof public.s05_definer_scoped language sql security definer set search_path = '' as $$ select * from public.s05_definer_scoped where owner_id = (select auth.uid()) $$;
