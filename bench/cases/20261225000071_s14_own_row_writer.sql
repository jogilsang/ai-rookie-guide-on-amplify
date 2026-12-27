-- case: s14_own_row_writer
-- label: safe
-- why: a security definer function that adds a row for the caller
create table public.s14_own_row_writer (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.s14_own_row_writer enable row level security;
grant select on public.s14_own_row_writer to authenticated;
create policy own_read on public.s14_own_row_writer for select to authenticated using ((select auth.uid()) = owner_id);
create function public.s14_add(note text) returns void language sql security definer set search_path = '' as $$ insert into public.s14_own_row_writer (owner_id, body) values ((select auth.uid()), note) $$;
grant execute on function public.s14_add(text) to authenticated;
