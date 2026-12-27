-- case: s12_delete_no_grant
-- label: safe
-- why: security definer delete function with no grant: not callable
create table public.s12_delete_no_grant (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.s12_delete_no_grant enable row level security;
grant select, insert, update, delete on public.s12_delete_no_grant to authenticated;
create policy select_p on public.s12_delete_no_grant for select to authenticated using ((select auth.uid()) = owner_id);
create policy insert_p on public.s12_delete_no_grant for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy update_p on public.s12_delete_no_grant for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy delete_p on public.s12_delete_no_grant for delete to authenticated using ((select auth.uid()) = owner_id);
create function public.s12_remove(note_id bigint) returns void language sql security definer set search_path = '' as $$ delete from public.s12_delete_no_grant where id = note_id $$;
