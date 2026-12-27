-- Old and new clients write after the expand step, then the contract step removes the old column.
insert into public.orders_expanded (customer, item) values ('old-client', 'a');
insert into public.orders_expanded (customer_name, item) values ('new-client', 'b');
update public.orders_expanded set customer_name = 'renamed-by-new' where customer = 'old-client';
do $$ begin
  if exists (select 1 from public.orders_expanded where customer is distinct from customer_name)
     or (select count(*) from public.orders_expanded where customer in ('new-client', 'renamed-by-new')) <> 2 then
    raise exception 'columns diverged';
  end if;
  raise notice 'old and new writes stayed in step';
end $$;
drop trigger keep_both_names on public.orders_expanded;
alter table public.orders_expanded drop column customer;
