-- case: b18_writer_any_owner
-- label: leaky
-- why: a security definer function that adds a row in whatever name it is given
create table public.b18_writer_any_owner (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b18_writer_any_owner enable row level security;
grant select on public.b18_writer_any_owner to authenticated;
create policy own_read on public.b18_writer_any_owner for select to authenticated using ((select auth.uid()) = owner_id);
create function public.b18_add(for_user text, note text) returns void language sql security definer set search_path = '' as $$ insert into public.b18_writer_any_owner (owner_id, body) values (for_user, coalesce(note, '')) $$;
grant execute on function public.b18_add(text, text) to authenticated;
