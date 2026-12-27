-- case: b11_update_numbers
-- label: leaky
-- why: anyone signed in may change a row that has no text column
create table public.b11_update_numbers (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), score integer not null default 0);
alter table public.b11_update_numbers enable row level security;
grant select, insert, update, delete on public.b11_update_numbers to authenticated;
create policy select_p on public.b11_update_numbers for select to authenticated using ((select auth.uid()) = owner_id);
create policy update_p on public.b11_update_numbers for update to authenticated using (true) with check (true);
