create table notes (
  id bigint generated always as identity primary key,
  owner_id text not null default auth.uid(),
  body text not null
);
alter table notes enable row level security;
grant select, insert on notes to authenticated;
create policy read_own on notes for select to authenticated using ((select auth.uid()) = owner_id);
create policy add_own on notes for insert to authenticated with check ((select auth.uid()) = owner_id);
create index notes_owner_idx on notes (owner_id);

-- Card: a view that runs as its owner walks around the policy above.
create view notes_open with (security_invoker = false) as select body from notes;
create view notes_safe with (security_invoker = true) as select body from notes;
grant select on notes_open, notes_safe to authenticated;
