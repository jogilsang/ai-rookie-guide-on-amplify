-- case: b02_rls_off
-- label: leaky
-- why: row level security switched off by hand
create table public.b02_rls_off (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
grant select, insert, update, delete on public.b02_rls_off to authenticated;
alter table public.b02_rls_off disable row level security;
