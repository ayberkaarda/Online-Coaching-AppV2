-- =============================================================================
-- 20261228110000_progression_decisions.sql
--
-- Weight progression with coach approval. The rule itself is a pure function in
-- packages/domain; the suggestion is computed from workout_logs and never stored.
-- Only the coach's DECISION is stored, so a dismissed suggestion does not return
-- until there is newer training evidence.
--
-- Clients can read their own decisions and cannot write any (no insert policy for
-- them, and no update or delete policy for anyone). Both restrictive gates apply.
-- =============================================================================

create table if not exists public.progression_decisions (
  id             uuid          primary key default gen_random_uuid(),
  client_id      uuid          not null references public.profiles (id) on delete cascade,
  exercise_name  text          not null,
  from_weight_kg numeric(6, 2) not null,
  to_weight_kg   numeric(6, 2) not null,
  decision       text          not null,
  evidence_at    timestamptz   not null,
  -- Rows of the plan at that time, sorted. No foreign key: a later save may remove them.
  plan_exercise_ids uuid[]     not null,
  decided_by     uuid          default auth.uid() references public.profiles (id) on delete set null,
  decided_at     timestamptz   not null default now(),
  constraint progression_decisions_name_chk     check (length(btrim(exercise_name)) between 1 and 200),
  constraint progression_decisions_weight_chk   check (from_weight_kg >= 0 and to_weight_kg > 0 and to_weight_kg < 1000),
  constraint progression_decisions_decision_chk check (decision in ('accepted', 'dismissed'))
);

comment on table public.progression_decisions is
  'Koçun ağırlık ilerletme önerisi hakkındaki kararı. Öneri saklanmaz, workout_logs üzerinden hesaplanır (packages/domain). evidence_at: kararın dayandığı son setin zamanı.';

-- One decision per prescription and evidence: a double click cannot notify the client twice.
create unique index if not exists progression_decisions_evidence_uniq
  on public.progression_decisions (client_id, lower(exercise_name), evidence_at, plan_exercise_ids);

revoke all on public.progression_decisions from anon, authenticated;
-- Table privileges follow the repo convention; the policies below are the boundary
-- (no update or delete policy exists, so both affect zero rows).
grant select, insert, update, delete on public.progression_decisions to authenticated;
grant all on public.progression_decisions to service_role;

alter table public.progression_decisions enable row level security;
alter table public.progression_decisions force  row level security;

drop policy if exists progression_decisions_select on public.progression_decisions;
create policy progression_decisions_select on public.progression_decisions
  for select to authenticated
  using (client_id = auth.uid() or public.is_coach());

drop policy if exists progression_decisions_insert on public.progression_decisions;
create policy progression_decisions_insert on public.progression_decisions
  for insert to authenticated
  with check (public.is_coach() and decided_by = auth.uid());

drop policy if exists mfa_aal2_gate on public.progression_decisions;
create policy mfa_aal2_gate on public.progression_decisions
  as restrictive for all to authenticated
  using      (not (select public.is_coach()) or (select auth.jwt() ->> 'aal') = 'aal2')
  with check (not (select public.is_coach()) or (select auth.jwt() ->> 'aal') = 'aal2');

drop policy if exists account_active_gate on public.progression_decisions;
create policy account_active_gate on public.progression_decisions
  as restrictive for all to authenticated
  using      ((select public.is_active_user()))
  with check ((select public.is_active_user()));

-- Records the decision; on acceptance also updates the active plan and notifies the
-- client, all in one transaction. The notification text lives here, not in the client.
--
-- p_plan_exercise_ids: the plan rows the suggestion was computed for. The same exercise
-- can have a heavy and a light day, so the name alone is not enough. If any of the rows
-- is no longer in the active plan the whole decision is rejected.
create or replace function public.decide_progression(
  p_client_id      uuid,
  p_exercise_name  text,
  p_decision       text,
  p_from_weight_kg numeric,
  p_to_weight_kg   numeric,
  p_evidence_at    timestamptz,
  p_plan_exercise_ids uuid[]
)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_name text := btrim(p_exercise_name);
  v_ids  uuid[];
  v_rows integer;
  v_days text;
begin
  if not public.is_coach() then
    raise exception 'decide_progression: ağırlık önerisine yalnızca koç karar verebilir.' using errcode = '42501';
  end if;

  select array_agg(distinct x order by x) into v_ids from unnest(p_plan_exercise_ids) x;

  -- Waits for a plan save in progress, then checks the rows against its result.
  perform 1 from public.workout_plans wp where wp.client_id = p_client_id and wp.is_active for share;
  select count(*) into v_rows
    from public.workout_plan_exercises wpe
    join public.workout_plans wp on wp.id = wpe.plan_id
   where wp.client_id = p_client_id
     and wp.is_active
     and wpe.id = any (v_ids)
     and lower(btrim(wpe.name)) = lower(v_name);
  if v_rows = 0 or v_rows <> cardinality(v_ids) then
    raise exception 'Plan bu arada değişti, % için öneriyi yenileyin.', v_name using errcode = 'P0002';
  end if;

  insert into public.progression_decisions
    (client_id, exercise_name, from_weight_kg, to_weight_kg, decision, evidence_at, plan_exercise_ids)
  values
    (p_client_id, v_name, p_from_weight_kg, p_to_weight_kg, p_decision, p_evidence_at, v_ids);

  if p_decision <> 'accepted' then
    return;
  end if;

  update public.workout_plan_exercises set target_weight_kg = p_to_weight_kg where id = any (v_ids);

  -- Name the days only when the exercise also has rows that keep their target.
  if exists (
    select 1 from public.workout_plan_exercises wpe
      join public.workout_plans wp on wp.id = wpe.plan_id
     where wp.client_id = p_client_id and wp.is_active
       and lower(btrim(wpe.name)) = lower(v_name)
       and wpe.id <> all (v_ids)
  ) then
    select ' (' || string_agg(d.day, ', ' order by
             array_position(array['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'], d.day)) || ')'
      into v_days
      from (select distinct wpe.day from public.workout_plan_exercises wpe
             where wpe.id = any (v_ids)) d;
  end if;

  insert into public.notifications (client_id, title, message)
  values (
    p_client_id,
    'Yeni hedef ağırlık',
    -- trim_scale drops trailing zeros; Turkish uses a decimal comma.
    v_name || coalesce(v_days, '') || ' için yeni hedefin ' || replace(trim_scale(p_to_weight_kg)::text, '.', ',') || ' kg.'
  );
end;
$$;

revoke all     on function public.decide_progression(uuid, text, text, numeric, numeric, timestamptz, uuid[]) from public, anon;
grant  execute on function public.decide_progression(uuid, text, text, numeric, numeric, timestamptz, uuid[]) to authenticated;

-- DOWN:
--   drop function if exists public.decide_progression(uuid, text, text, numeric, numeric, timestamptz, uuid[]);
--   drop table if exists public.progression_decisions;
