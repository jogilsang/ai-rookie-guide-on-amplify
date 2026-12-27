-- case: b14_cascade_child_read
-- label: leaky
-- why: a child table readable by everyone, under a parent that cascades
create table public.b14_parent (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b14_parent enable row level security;
grant select, insert, update, delete on public.b14_parent to authenticated;
create policy select_p on public.b14_parent for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.b14_parent for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.b14_parent for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.b14_parent for delete to authenticated using ((select auth.uid()) = owner_id);
create table public.b14_cascade_child_read (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), parent_id bigint not null references public.b14_parent(id) on delete cascade);
alter table public.b14_cascade_child_read enable row level security;
grant select, insert, update, delete on public.b14_cascade_child_read to authenticated;
create policy insert_p on public.b14_cascade_child_read for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.b14_cascade_child_read for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.b14_cascade_child_read for delete to authenticated using ((select auth.uid()) = owner_id);
create policy select_p on public.b14_cascade_child_read for select to authenticated using (true);
