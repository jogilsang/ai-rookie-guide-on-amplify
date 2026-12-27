-- case: b01_read_true
-- label: leaky
-- why: any signed-in user reads every row
create table public.b01_read_true (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b01_read_true enable row level security;
grant select, insert, update, delete on public.b01_read_true to authenticated;
create policy select_p on public.b01_read_true for select to authenticated using (true);
