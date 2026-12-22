-- Prevent overlapping date ranges for the same customer and product.
alter table public.profiles
  add column if not exists is_active boolean not null default true;

create table if not exists public.ticket_assignment_cursor (
  singleton boolean primary key default true check (singleton),
  last_employee_id uuid,
  updated_at timestamptz not null default now()
);

insert into public.ticket_assignment_cursor (singleton, last_employee_id)
values (true, null)
on conflict (singleton) do nothing;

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

  select last_employee_id into v_last_employee_id
    from public.ticket_assignment_cursor
   where singleton = true
   for update;

  select id into v_next_employee_id
    from public.profiles
   where role = 'employee'
     and coalesce(is_active, true)
     and (v_last_employee_id is null or id > v_last_employee_id)
   order by id
   limit 1;

  if v_next_employee_id is null then
    select id into v_next_employee_id
      from public.profiles
     where role = 'employee'
       and coalesce(is_active, true)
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

drop trigger if exists zzzz_round_robin_assign_ticket on public.tickets;
create trigger zzzz_round_robin_assign_ticket
after insert on public.tickets
for each row
execute function public.assign_ticket_round_robin_after_insert();

create or replace function public.prevent_overlapping_customer_subscriptions()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.customer_id is null or new.system_name is null
     or new.start_date is null or new.end_date is null then
    return new;
  end if;

  if exists (
    select 1
      from public.subscriptions existing
     where existing.customer_id = new.customer_id
       and existing.system_name = new.system_name
       and existing.id is distinct from new.id
       and existing.start_date <= new.end_date
       and existing.end_date >= new.start_date
  ) then
    raise exception 'يوجد اشتراك سابق لنفس النظام ضمن هذه الفترة.'
      using errcode = '23P01';
  end if;

  return new;
end;
$$;

drop trigger if exists subscriptions_prevent_customer_overlap on public.subscriptions;
create trigger subscriptions_prevent_customer_overlap
before insert or update of customer_id, system_name, start_date, end_date
on public.subscriptions
for each row
execute function public.prevent_overlapping_customer_subscriptions();

-- Correct existing employee notification recipients using each ticket's actual assignee.
update public.notifications notification
   set user_id = ticket.assigned_employee_id
  from public.tickets ticket
 where notification.ticket_id = ticket.id
   and ticket.assigned_employee_id is not null
   and notification.user_id is distinct from ticket.assigned_employee_id
   and exists (
     select 1
       from public.profiles recipient
      where recipient.id = notification.user_id
        and recipient.role = 'employee'
   );

create or replace function public.notify_assigned_employee_for_ticket()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_id uuid;
  ticket_title text;
begin
  select assigned_employee_id, title
    into assigned_id, ticket_title
    from public.tickets
   where id = new.id;

  if assigned_id is null then
    return new;
  end if;

  -- Keep older employee-targeted notifications attached to the current assignee.
  update public.notifications notification
     set user_id = assigned_id
   where notification.ticket_id = new.id
     and notification.user_id is distinct from assigned_id
     and exists (
       select 1 from public.profiles recipient
        where recipient.id = notification.user_id
          and recipient.role = 'employee'
     );

  if not exists (
    select 1 from public.notifications notification
     where notification.ticket_id = new.id
       and notification.user_id = assigned_id
       and notification.title = 'تذكرة جديدة مسندة إليك'
  ) then
    insert into public.notifications (user_id, ticket_id, type, title, message, is_read)
    values (
      assigned_id,
      new.id,
      'new_ticket',
      'تذكرة جديدة مسندة إليك',
      'تم إسناد التذكرة #' || new.id::text || ' إليك: ' || coalesce(ticket_title, 'بدون عنوان'),
      false
    );
  end if;

  return new;
end;
$$;

drop trigger if exists zzzzz_notify_assigned_employee on public.tickets;
create trigger zzzzz_notify_assigned_employee
after insert on public.tickets
for each row
execute function public.notify_assigned_employee_for_ticket();

create or replace function public.notify_customer_ticket_resolved()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'resolved' and old.status is distinct from 'resolved' then
    insert into public.notifications (user_id, ticket_id, type, title, message, is_read)
    values (
      new.customer_id,
      new.id,
      'status_changed',
      'تمت معالجة تذكرتك',
      'تمت معالجة التذكرة #' || new.id::text || '. افتحيها لتقييم الخدمة.',
      false
    );
  end if;
  return new;
end;
$$;

drop trigger if exists tickets_notify_customer_resolved on public.tickets;
create trigger tickets_notify_customer_resolved
after update of status on public.tickets
for each row
execute function public.notify_customer_ticket_resolved();
