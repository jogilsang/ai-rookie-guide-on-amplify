-- "Signed in" is not "the owner". A new migration, because an applied one is never edited.
drop policy signed_in_read on public.notes;
drop policy signed_in_insert on public.notes;
drop policy signed_in_update on public.notes;
drop policy signed_in_delete on public.notes;
create policy own_read   on public.notes for select to authenticated using ((select auth.uid()) = owner_id);
create policy own_insert on public.notes for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy own_update on public.notes for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy own_delete on public.notes for delete to authenticated using ((select auth.uid()) = owner_id);
