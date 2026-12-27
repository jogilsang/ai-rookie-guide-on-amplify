-- case: b07_extra_policy
-- label: leaky
-- why: a second permissive policy undoes a correct one
create table public.b07_extra_policy (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b07_extra_policy enable row level security;
grant select, insert, update, delete on public.b07_extra_policy to authenticated;
create policy select_p on public.b07_extra_policy for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.b07_extra_policy for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.b07_extra_policy for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.b07_extra_policy for delete to authenticated using ((select auth.uid()) = owner_id);
create policy search_p on public.b07_extra_policy for select to authenticated using (length(body) > 0);
