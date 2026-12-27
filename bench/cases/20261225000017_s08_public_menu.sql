-- case: s08_public_menu
-- label: safe
-- why: a menu that is meant to be public
create table public.s08_public_menu (id bigint generated always as identity primary key, dish text not null);
alter table public.s08_public_menu enable row level security;
grant select on public.s08_public_menu to anon, authenticated;
create policy menu_p on public.s08_public_menu for select to anon, authenticated using (true);
