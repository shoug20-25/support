-- Add the required notification type to ticket assignment and resolution notices.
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
