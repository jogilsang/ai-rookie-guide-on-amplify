-- The fix an assistant may offer for "my note list is empty": let signed-in users in.
-- `amplify db lint` reports nothing for this file. Anyone can sign up, so anyone is "signed in".
create table public.notes (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.notes enable row level security;
grant select, insert, update, delete on public.notes to authenticated;
create policy signed_in_read   on public.notes for select to authenticated using ((select auth.uid()) is not null);
create policy signed_in_insert on public.notes for insert to authenticated with check ((select auth.uid()) is not null);
create policy signed_in_update on public.notes for update to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);
create policy signed_in_delete on public.notes for delete to authenticated using ((select auth.uid()) is not null);
