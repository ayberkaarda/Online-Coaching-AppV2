-- =============================================================================
-- 20261228100000_plan_carry_over.sql
--
-- save_workout_plan() rewrites the plan rows from text on every save. Anything that
-- is not in the text (video link, target weight, target RPE, target %1RM) was lost,
-- and publishing a new version also dropped the mesocycles. This version carries
-- both over from the previous active plan.
--
-- Every old row is used at most once. Matching runs in four passes:
--   1. same day, exercise, sets and reps
--   2. same exercise, sets and reps on another day (the row was moved)
--   3. same day and exercise (the sets or reps were edited)
--   4. same exercise on another day
-- Passes 2 and 4 need exactly one old and one new candidate, otherwise nothing is copied.
-- A new row without a match still gets the video of the same exercise, never its targets.
--
-- A matched row of a draft also keeps its id: a phone that logged sets offline still
-- refers to it.
--
-- Saves of one client's plan run one after another, and an edit of a plan row waits for a
-- save in progress, so an accepted weight cannot be overwritten by an older snapshot.
--
-- Rows of an archived plan version can no longer be changed by users, so an editor that
-- was left open cannot write to the old version unnoticed.
--
-- Signature, SECURITY INVOKER and the publish/draft rules are unchanged
-- (see 20260817210000). Idempotent: `create or replace`, guarded constraint.
-- =============================================================================

-- The link is rendered as an anchor or an embed for the client, so only https is stored.
do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'workout_plan_exercises_video_url_chk'
       and conrelid = 'public.workout_plan_exercises'::regclass
  ) then
    alter table public.workout_plan_exercises
      add constraint workout_plan_exercises_video_url_chk
      check (video_url is null or (video_url ~ '^https://[^[:space:]]+$' and length(video_url) <= 500))
      not valid;
  end if;

  -- The column took any text before. Old links are not dropped here: the constraint
  -- already holds for new writes and stays unvalidated until those rows are fixed.
  begin
    alter table public.workout_plan_exercises validate constraint workout_plan_exercises_video_url_chk;
  exception when check_violation then
    raise warning 'workout_plan_exercises_video_url_chk is not validated: old rows hold links that are not https.';
  end;
end
$$;

create or replace function public.guard_archived_plan_rows()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if not public.is_end_user_write() then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  -- Waits for a save in progress; the check below then sees its result.
  perform 1 from public.workout_plans wp
    where wp.id in (case when tg_op <> 'INSERT' then old.plan_id end,
                    case when tg_op <> 'DELETE' then new.plan_id end)
      for share;

  if exists (
    select 1 from public.workout_plans wp
     where not wp.is_active
       -- An inactive plan with no newer version is a draft, not an archive.
       and exists (select 1 from public.workout_plans newer
                    where newer.client_id = wp.client_id and newer.version > wp.version)
       and wp.id in (case when tg_op <> 'INSERT' then old.plan_id end,
                     case when tg_op <> 'DELETE' then new.plan_id end)
  ) then
    raise exception 'Bu plan sürümü arşivlendi. Sayfayı yenileyip güncel planı düzenleyin.' using errcode = '55000';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists workout_plan_exercises_guard_archived on public.workout_plan_exercises;
create trigger workout_plan_exercises_guard_archived
  before insert or update or delete on public.workout_plan_exercises
  for each row execute function public.guard_archived_plan_rows();

drop trigger if exists mesocycles_guard_archived on public.mesocycles;
create trigger mesocycles_guard_archived
  before insert or update or delete on public.mesocycles
  for each row execute function public.guard_archived_plan_rows();

create or replace function public.save_workout_plan(
  p_client_ids uuid[],
  p_plan       jsonb
)
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_client_id uuid;
  v_plan_id   uuid;
  v_prev_id   uuid;
  v_carry     jsonb;
  v_used      integer[];
  v_done      uuid[];
  v_notes     text;
  v_next      integer;
  v_day       text;
  v_text      text;
  v_count     integer := 0;
begin
  if p_client_ids is null or coalesce(array_length(p_client_ids, 1), 0) = 0 then
    raise exception 'save_workout_plan: en az bir danışan seçilmelidir.' using errcode = '22023';
  end if;

  if p_plan is null or jsonb_typeof(p_plan) <> 'object' then
    raise exception 'save_workout_plan: p_plan bir JSON nesnesi olmalıdır.' using errcode = '22023';
  end if;

  -- Unknown day keys are rejected before any row is written: silent data loss is not
  -- acceptable on a write path.
  for v_day in select key from jsonb_each_text(p_plan) loop
    if v_day not in ('Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar') then
      raise exception 'save_workout_plan: geçersiz gün anahtarı %.', v_day using errcode = '22023';
    end if;
  end loop;

  -- Fixed order, so two saves for overlapping client lists cannot deadlock.
  for v_client_id in select x from unnest(p_client_ids) as x order by x loop
    if v_client_id is null then
      raise exception 'save_workout_plan: client_id NULL olamaz.' using errcode = '22023';
    end if;

    perform pg_advisory_xact_lock(hashtextextended('workout_plan:' || v_client_id::text, 0));

    v_plan_id := null;
    v_prev_id := null;
    v_notes   := null;

    select wp.id, wp.notes
      into v_plan_id, v_notes
      from public.workout_plans wp
     where wp.client_id = v_client_id
       and wp.is_active
     limit 1
       for update;

    -- Read before the draft branch deletes the rows. Rows without any target are included:
    -- they have to use up their own match, or another day's targets would land on them.
    select coalesce(jsonb_agg(jsonb_build_object(
             'idx',     r.idx,
             'id',      r.id,
             'day',     r.day,
             'key',     r.key,
             'sets',    r.target_sets,
             'reps',    r.target_reps,
             'video',   r.video_url,
             'weight',  r.target_weight_kg,
             'rpe',     r.target_rpe,
             'percent', r.target_percent_1rm
           )), '[]'::jsonb)
      into v_carry
      from (
        select row_number() over (order by wpe.day, wpe.position, wpe.id) as idx,
               lower(btrim(coalesce(wpe.name, wpe.raw_line))) as key,
               wpe.*
          from public.workout_plan_exercises wpe
         where wpe.plan_id = v_plan_id
      ) r;

    if v_plan_id is not null and public.workout_plan_has_history(v_plan_id) then
      -- PUBLISH: archive first, then open the next version. Archived rows stay, because
      -- workout_logs.plan_exercise_id (ON DELETE SET NULL) points at them.
      update public.workout_plans set is_active = false where id = v_plan_id;
      v_prev_id := v_plan_id;
      v_plan_id := null;
    elsif v_plan_id is not null then
      -- DRAFT: rewrite in place. The plan id stays, so its mesocycles stay too.
      update public.workout_plans set updated_at = now() where id = v_plan_id;
      delete from public.workout_plan_exercises where plan_id = v_plan_id;
    end if;

    if v_plan_id is null then
      select coalesce(max(wp.version), 0) + 1
        into v_next
        from public.workout_plans wp
       where wp.client_id = v_client_id;

      insert into public.workout_plans (client_id, version, is_active, notes)
      values (v_client_id, v_next, true, v_notes)
      returning id into v_plan_id;
    end if;

    for v_day, v_text in select key, value from jsonb_each_text(p_plan) loop
      perform public.explode_plan_day(v_plan_id, v_day, v_text);
    end loop;

    v_used := '{}';
    v_done := '{}';
    for v_pass in 1..4 loop
      with old_rows as (
        select o.*,
               row_number() over w as nth,
               count(*) over w2 as candidates
          from jsonb_to_recordset(v_carry)
               as o(idx int, id uuid, day text, key text, sets int, reps int,
                    video text, weight numeric, rpe numeric, percent numeric)
         where o.idx <> all (v_used)
        window w2 as (partition by o.key,
                                  case when v_pass in (1, 3) then o.day end,
                                  case when v_pass <= 2 then o.sets end,
                                  case when v_pass <= 2 then o.reps end),
               w as (w2 order by o.idx)
      ),
      new_rows as (
        select t.id, t.day, t.target_sets as sets, t.target_reps as reps, k.key,
               row_number() over w as nth,
               count(*) over w2 as candidates
          from public.workout_plan_exercises t
         cross join lateral (select lower(btrim(coalesce(t.name, t.raw_line))) as key) k
         where t.plan_id = v_plan_id
           and t.id <> all (v_done)
        window w2 as (partition by k.key,
                                  case when v_pass in (1, 3) then t.day end,
                                  case when v_pass <= 2 then t.target_sets end,
                                  case when v_pass <= 2 then t.target_reps end),
               w as (w2 order by t.position, t.id)
      ),
      pairs as (
        select n.id, o.idx, o.id as old_id, o.video, o.weight, o.rpe, o.percent
          from new_rows n
          join old_rows o
            on o.key = n.key
           and o.nth = n.nth
           and (v_pass in (2, 4) or o.day = n.day)
           and (v_pass > 2 or (o.sets is not distinct from n.sets and o.reps is not distinct from n.reps))
           and (v_pass in (1, 3) or (o.candidates = 1 and n.candidates = 1))
      ),
      written as (
        update public.workout_plan_exercises wpe
           set id                 = case when v_prev_id is null then p.old_id else wpe.id end,
               video_url          = case when p.video ~ '^https://[^[:space:]]+$' and length(p.video) <= 500 then p.video end,
               target_weight_kg   = p.weight,
               target_rpe         = p.rpe,
               target_percent_1rm = p.percent
          from pairs p
         where wpe.id = p.id
        returning wpe.id, p.idx
      )
      select v_used || coalesce(array_agg(w.idx), '{}'),
             v_done || coalesce(array_agg(w.id), '{}')
        into v_used, v_done
        from written w;
    end loop;

    -- A technique video belongs to the exercise, not to the day.
    update public.workout_plan_exercises wpe
       set video_url = (
             select o.video
               from jsonb_to_recordset(v_carry) as o(idx int, key text, video text)
              where o.key = lower(btrim(coalesce(wpe.name, wpe.raw_line)))
                and o.video ~ '^https://[^[:space:]]+$' and length(o.video) <= 500
              order by o.idx
              limit 1)
     where wpe.plan_id = v_plan_id
       and wpe.id <> all (v_done);

    if v_prev_id is not null then
      insert into public.mesocycles (plan_id, name, weeks, deload_week, goal, position)
      select v_plan_id, m.name, m.weeks, m.deload_week, m.goal, m.position
        from public.mesocycles m
       where m.plan_id = v_prev_id;
    end if;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

comment on function public.save_workout_plan(uuid[], jsonb)
  is 'Antrenman planı kaydetme/yayınlama RPC''si. SECURITY INVOKER (RLS uygulanır). Aktif plana bağlı log varsa yeni versiyon yayınlar, yoksa taslağı yerinde yazar. Video bağlantısı, hedef ağırlık, hedef RPE ve %1RM aynı adlı egzersize taşınır; yeni versiyona mezosiklüler de kopyalanır (20261228100000).';

do $$
begin
  if exists (
    select 1 from pg_proc p
     where p.proname = 'save_workout_plan'
       and p.pronamespace = 'public'::regnamespace
       and p.prosecdef
  ) then
    raise exception 'DOGRULAMA BASARISIZ: save_workout_plan SECURITY DEFINER olmus -- RLS baypasi';
  end if;
end
$$;

-- DOWN: drop the two *_guard_archived triggers and guard_archived_plan_rows(), re-run the save_workout_plan() definition from 20260817210000 and
--   alter table public.workout_plan_exercises drop constraint if exists workout_plan_exercises_video_url_chk;
