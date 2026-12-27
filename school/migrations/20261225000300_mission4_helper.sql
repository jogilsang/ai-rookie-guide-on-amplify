-- Accident 4: diary_owner is correct, then a "recent notes" helper is added.
-- Amplify does not let clients execute a new function by default; the grant below is the line that opens it.
-- For the course the leaking helper returns only the three fictional classmates, never another visitor's row.
create function public.diary_recent() returns table (author text, body text)
language sql security definer set search_path = ''
as $$ select author, body from public.diary_owner where owner_id like 'seed-%' order by id limit 3 $$;
grant execute on function public.diary_recent() to authenticated;
-- The same question with the caller's rights: row level security applies again.
create function public.diary_recent_fixed() returns table (author text, body text)
language sql security invoker set search_path = ''
as $$ select author, body from public.diary_owner order by id limit 3 $$;
grant execute on function public.diary_recent_fixed() to authenticated;
