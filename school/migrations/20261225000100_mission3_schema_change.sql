-- Mission 3: two ways to rename a column while an old client is still around.
-- orders_renamed: the rename an assistant usually writes.
create table public.orders_renamed (id bigint generated always as identity primary key, customer_name text not null, item text not null);
-- orders_expanded: add the new column next to the old one, remove the old one later.
create table public.orders_expanded (id bigint generated always as identity primary key, customer text not null, item text not null,
  customer_name text generated always as (customer) stored);
alter table public.orders_renamed enable row level security;
alter table public.orders_expanded enable row level security;
create policy board_is_public on public.orders_renamed for select to anon, authenticated using (true);
create policy board_is_public on public.orders_expanded for select to anon, authenticated using (true);
grant select on public.orders_renamed to anon, authenticated;
grant select on public.orders_expanded to anon, authenticated;
insert into public.orders_renamed (customer_name, item) values ('Sora', 'Rye loaf'), ('Theo', 'Six scones');
insert into public.orders_expanded (customer, item) values ('Sora', 'Rye loaf'), ('Theo', 'Six scones');
