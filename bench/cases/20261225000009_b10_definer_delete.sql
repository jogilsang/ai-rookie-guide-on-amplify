-- case: b10_definer_delete
-- label: leaky
-- why: a granted security definer function deletes any row by id
create table public.b10_definer_delete (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b10_definer_delete enable row level security;
grant select, insert, update, delete on public.b10_definer_delete to authenticated;
create policy select_p on public.b10_definer_delete for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.b10_definer_delete for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.b10_definer_delete for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.b10_definer_delete for delete to authenticated using ((select auth.uid()) = owner_id);
create function public.b10_remove(note_id bigint) returns void language sql security definer set search_path = '' as $$ delete from public.b10_definer_delete where id = note_id $$;
grant execute on function public.b10_remove(bigint) to authenticated;
