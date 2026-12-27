-- The first version of "add the new column first" used a generated column. That kept old readers alive but a new
-- client could not write customer_name, and customer could never be dropped. This is the version that works.
alter table public.orders_expanded alter column customer_name drop expression;
create function public.orders_expanded_sync() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.customer := coalesce(new.customer, new.customer_name);
    new.customer_name := coalesce(new.customer_name, new.customer);
  elsif new.customer is distinct from old.customer then
    new.customer_name := new.customer;
  elsif new.customer_name is distinct from old.customer_name then
    new.customer := new.customer_name;
  end if;
  return new;
end $$;
create trigger keep_both_names before insert or update on public.orders_expanded
  for each row execute function public.orders_expanded_sync();
