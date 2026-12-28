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
  decided_by     uuid          default auth.uid() references public.profiles (id) on delete set null,
  decided_at     timestamptz   not null default now(),
  constraint progression_decisions_name_chk     check (length(btrim(exercise_name)) between 1 and 200),
  constraint progression_decisions_weight_chk   check (from_weight_kg >= 0 and to_weight_kg > 0 and to_weight_kg < 1000),
  constraint progression_decisions_decision_chk check (decision in ('accepted', 'dismissed'))
);

comment on table public.progression_decisions is
  'Koçun ağırlık ilerletme önerisi hakkındaki kararı. Öneri saklanmaz, workout_logs üzerinden hesaplanır (packages/domain). evidence_at: kararın dayandığı son setin zamanı.';

-- One decision per exercise and evidence: a double click cannot notify the client twice.
create unique index if not exists progression_decisions_evidence_uniq
  on public.progression_decisions (client_id, lower(exercise_name), evidence_at);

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
create or replace function public.decide_progression(
  p_client_id      uuid,
  p_exercise_name  text,
  p_decision       text,
  p_from_weight_kg numeric,
  p_to_weight_kg   numeric,
  p_evidence_at    timestamptz
)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_name text := btrim(p_exercise_name);
  v_rows integer;
begin
  if not public.is_coach() then
    raise exception 'decide_progression: ağırlık önerisine yalnızca koç karar verebilir.' using errcode = '42501';
  end if;

  insert into public.progression_decisions
    (client_id, exercise_name, from_weight_kg, to_weight_kg, decision, evidence_at)
  values
    (p_client_id, v_name, p_from_weight_kg, p_to_weight_kg, p_decision, p_evidence_at);

  if p_decision <> 'accepted' then
    return;
  end if;

  update public.workout_plan_exercises wpe
     set target_weight_kg = p_to_weight_kg
    from public.workout_plans wp
   where wp.id = wpe.plan_id
     and wp.client_id = p_client_id
     and wp.is_active
     and lower(btrim(wpe.name)) = lower(v_name);
  get diagnostics v_rows = row_count;

  if v_rows = 0 then
    raise exception 'decide_progression: % aktif planda yok.', v_name using errcode = 'P0002';
  end if;

  insert into public.notifications (client_id, title, message)
  values (
    p_client_id,
    'Yeni hedef ağırlık',
    -- trim_scale drops trailing zeros; Turkish uses a decimal comma.
    v_name || ' için yeni hedefin ' || replace(trim_scale(p_to_weight_kg)::text, '.', ',') || ' kg.'
  );
end;
$$;

revoke all     on function public.decide_progression(uuid, text, text, numeric, numeric, timestamptz) from public, anon;
grant  execute on function public.decide_progression(uuid, text, text, numeric, numeric, timestamptz) to authenticated;

-- DOWN:
--   drop function if exists public.decide_progression(uuid, text, text, numeric, numeric, timestamptz);
--   drop table if exists public.progression_decisions;
