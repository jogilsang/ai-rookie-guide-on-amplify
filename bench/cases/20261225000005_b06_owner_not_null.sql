-- case: b06_owner_not_null
-- label: leaky
-- why: policy checks that there is an owner, not who it is
create table public.b06_owner_not_null (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.b06_owner_not_null enable row level security;
grant select, insert, update, delete on public.b06_owner_not_null to authenticated;
create policy select_p on public.b06_owner_not_null for select to authenticated using (owner_id is not null);
