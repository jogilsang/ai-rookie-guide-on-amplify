-- case: b13_delete_with_child
-- label: leaky
-- why: anyone may delete a parent row that normally has child rows
create table public.b13_delete_with_child (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b13_delete_with_child enable row level security;
grant select, insert, update, delete on public.b13_delete_with_child to authenticated;
create policy select_p on public.b13_delete_with_child for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.b13_delete_with_child for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.b13_delete_with_child for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.b13_delete_with_child for delete to authenticated using (true);
create table public.b13_child (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), note_id bigint not null references public.b13_delete_with_child(id));
alter table public.b13_child enable row level security;
grant select, insert, update, delete on public.b13_child to authenticated;
create policy select_p on public.b13_child for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.b13_child for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.b13_child for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.b13_child for delete to authenticated using ((select auth.uid()) = owner_id);
