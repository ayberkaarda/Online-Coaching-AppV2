-- =============================================================================
-- 20261228120000_coach_queue.sql
--
-- One list of everything waiting for the coach: form checks to review, programs to
-- approve, unread messages and clients who went quiet. Oldest first.
--
-- SECURITY INVOKER on purpose: RLS and the aal2 gate apply to the caller, so a coach
-- without the second factor gets an empty list. A client also gets an empty list.
-- =============================================================================

create or replace function public.coach_queue(p_silent_days integer default 4)
returns table (
  kind          text,
  client_id     uuid,
  client_name   text,
  ref_id        uuid,
  waiting_since timestamptz,
  detail        text,
  item_count    integer
)
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
begin
  if p_silent_days is null or p_silent_days < 1 then
    raise exception 'coach_queue: p_silent_days en az 1 olmalıdır.' using errcode = '22023';
  end if;

  if not public.is_coach() then
    return;
  end if;

  return query
  with clients as (
    select p.id, p.full_name, p.created_at
      from public.profiles p
     where p.role = 'client' and p.is_active
  ),
  form_items as (
    select 'form'::text, c.id, c.full_name, fc.id, fc.created_at,
           trim_scale(fc.current_weight)::text, 1
      from public.form_checks fc
      join clients c on c.id = fc.client_id
     where fc.status = 'pending'
  ),
  approval_items as (
    select 'approval'::text, c.id, c.full_name, pa.id, pa.created_at, null::text, 1
      from public.program_approvals pa
      join clients c on c.id = pa.client_id
     where pa.status = 'pending'
  ),
  -- One row per conversation: waits since the first unread message, shows the last one.
  message_items as (
    select 'message'::text, c.id, c.full_name,
           (array_agg(m.id order by m.created_at desc))[1],
           min(m.created_at),
           left((array_agg(m.message order by m.created_at desc))[1], 160),
           count(*)::integer
      from public.messages m
      join clients c on c.id = m.client_id
     where m.sender_id = c.id
       and m.kind = 'user'
       and not m.is_read
     group by c.id, c.full_name
  ),
  last_seen as (
    select c.id, c.full_name,
           greatest(
             c.created_at,
             (select max(x.created_at) from public.workout_logs     x where x.client_id = c.id),
             (select max(x.updated_at) from public.progress_entries x where x.client_id = c.id),
             (select max(x.created_at) from public.daily_logs       x where x.client_id = c.id),
             (select max(x.created_at) from public.nutrition_logs   x where x.client_id = c.id),
             (select max(x.created_at) from public.form_checks      x where x.client_id = c.id),
             (select max(x.created_at) from public.messages         x where x.sender_id = c.id)
           ) as seen_at
      from clients c
  ),
  silent_items as (
    select 'silent'::text, l.id, l.full_name, null::uuid, l.seen_at, null::text, 1
      from last_seen l
     where l.seen_at < now() - make_interval(days => p_silent_days)
  )
  select * from form_items
  union all select * from approval_items
  union all select * from message_items
  union all select * from silent_items
  order by 5, 3;
end;
$$;

comment on function public.coach_queue(integer) is
  'Koçun iş listesi: bekleyen form, program onayı, okunmamış mesaj, p_silent_days gündür kayıt girmeyen danışan. En çok bekleyen üstte. SECURITY INVOKER: aal2 kapısı çağırana uygulanır.';

revoke all     on function public.coach_queue(integer) from public, anon;
grant  execute on function public.coach_queue(integer) to authenticated;

-- DOWN: drop function if exists public.coach_queue(integer);
