-- case: s02_no_policy
-- label: safe
-- why: row level security with no policy: nobody reads anything
create table public.s02_no_policy (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
alter table public.s02_no_policy enable row level security;
grant select, insert, update, delete on public.s02_no_policy to authenticated;
