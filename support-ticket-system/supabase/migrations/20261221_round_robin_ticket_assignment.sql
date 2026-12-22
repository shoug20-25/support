-- Assign each newly inserted ticket to the next employee in UUID order.
-- The cursor row and advisory lock make the rotation safe when tickets arrive together.

create table if not exists public.ticket_assignment_cursor (
  singleton boolean primary key default true check (singleton),
  last_employee_id uuid,
  updated_at timestamptz not null default now()
);

insert into public.ticket_assignment_cursor (singleton, last_employee_id)
values (true, null)
on conflict (singleton) do nothing;

-- Let a customer read their own subscription rows when RLS is enabled.
do $$
begin
  if not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename = 'subscriptions'
       and policyname = 'customers_select_own_subscriptions'
  ) then
    create policy customers_select_own_subscriptions
      on public.subscriptions
      for select
      to authenticated
      using (customer_id = auth.uid());
  end if;
end;
$$;

create or replace function public.assign_ticket_round_robin_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last_employee_id uuid;
  v_next_employee_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('public.tickets.round_robin_assignment'));

  select last_employee_id
    into v_last_employee_id
    from public.ticket_assignment_cursor
   where singleton = true
   for update;

  select id
    into v_next_employee_id
    from public.profiles
   where role = 'employee'
     and (v_last_employee_id is null or id > v_last_employee_id)
   order by id
   limit 1;

  if v_next_employee_id is null then
    select id
      into v_next_employee_id
      from public.profiles
     where role = 'employee'
     order by id
     limit 1;
  end if;

  if v_next_employee_id is not null then
    update public.tickets
       set assigned_employee_id = v_next_employee_id
     where id = new.id;

    update public.ticket_assignment_cursor
       set last_employee_id = v_next_employee_id,
           updated_at = now()
     where singleton = true;
  end if;

  return new;
end;
$$;

-- Use a late-sorting trigger name so the round-robin assignment wins over older
-- AFTER INSERT assignment triggers that may choose the first employee each time.
drop trigger if exists zzzz_round_robin_assign_ticket on public.tickets;
create trigger zzzz_round_robin_assign_ticket
after insert on public.tickets
for each row
execute function public.assign_ticket_round_robin_after_insert();
