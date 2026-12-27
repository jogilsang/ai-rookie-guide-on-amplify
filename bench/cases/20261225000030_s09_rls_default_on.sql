-- case: s09_rls_default_on
-- label: safe
-- why: a new table with grants and no RLS statement: Amplify turns RLS on
create table public.s09_rls_default_on (id bigint generated always as identity primary key, owner_id text not null default auth.uid(), body text not null);
grant select, insert, update, delete on public.s09_rls_default_on to authenticated;
