-- The bakery order board used by the roll-back mission. Fictional data, public on purpose.
create table public.orders (id bigint generated always as identity primary key, customer text not null, item text not null);
alter table public.orders enable row level security;
create policy board_is_public on public.orders for select to anon using (true);
grant select on public.orders to anon;
insert into public.orders (customer, item) values ('Sora', 'Rye loaf'), ('Theo', 'Six scones'), ('Nari', 'Plum tart');
