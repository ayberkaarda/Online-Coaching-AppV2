-- =============================================================================
-- 20261228170000_plan_owner_policies.sql
--
-- workout_plans had a second set of permissive policies that looked only at owner_id. Because
-- permissive policies are combined with OR, a client could write a plan with their own
-- owner_id and the client_id of somebody else, or move their own plan to somebody else.
--
-- No screen and no function writes through owner_id, so the four policies are removed. Every
-- plan is reached through client_id or is_coach(), as before 20260821120000. The mesocycle
-- policies follow the plan and lose the same branch. The column stays: it only records the
-- author and gives no access.
--
-- Idempotent. DOWN is at the end of the file.
-- =============================================================================

drop policy if exists workout_plans_owner_select on public.workout_plans;
drop policy if exists workout_plans_owner_insert on public.workout_plans;
drop policy if exists workout_plans_owner_update on public.workout_plans;
drop policy if exists workout_plans_owner_delete on public.workout_plans;

comment on column public.workout_plans.owner_id is
  'Author of the plan, for information only. Gives no access: policies use client_id and is_coach().';

drop policy if exists mesocycles_select on public.mesocycles;
create policy mesocycles_select
  on public.mesocycles
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.workout_plans wp
      where wp.id = mesocycles.plan_id
        and (wp.client_id = auth.uid() or public.is_coach())
    )
  );

drop policy if exists mesocycles_insert on public.mesocycles;
create policy mesocycles_insert
  on public.mesocycles
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.workout_plans wp
      where wp.id = mesocycles.plan_id
        and (public.is_coach() or wp.client_id = auth.uid())
    )
  );

drop policy if exists mesocycles_update on public.mesocycles;
create policy mesocycles_update
  on public.mesocycles
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.workout_plans wp
      where wp.id = mesocycles.plan_id
        and (public.is_coach() or wp.client_id = auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.workout_plans wp
      where wp.id = mesocycles.plan_id
        and (public.is_coach() or wp.client_id = auth.uid())
    )
  );

drop policy if exists mesocycles_delete on public.mesocycles;
create policy mesocycles_delete
  on public.mesocycles
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.workout_plans wp
      where wp.id = mesocycles.plan_id
        and (public.is_coach() or wp.client_id = auth.uid())
    )
  );

do $$
declare
  v_left    integer;
  v_foreign integer;
begin
  select count(*) into v_left
    from pg_policies p
   where p.schemaname = 'public'
     and p.tablename in ('workout_plans', 'mesocycles')
     and (p.qual ~ 'owner_id' or p.with_check ~ 'owner_id');
  if v_left <> 0 then
    raise exception 'owner_id must not give access to a plan, % policies still use it.', v_left;
  end if;

  -- Existing rows are reported and not changed: only a person can tell what they are.
  select count(*) into v_foreign
    from public.workout_plans wp
   where wp.owner_id is distinct from wp.client_id
     and wp.owner_id is not null
     and not public.is_coach(wp.owner_id);
  if v_foreign > 0 then
    raise warning 'workout_plans: % plans were written by another client. Check them by hand.', v_foreign;
  end if;
end
$$;

-- DOWN:
--   Run sections 4 (owner policies) and 7 (mesocycles) of 20260821120000 again. This opens the
--   write access between clients again.
