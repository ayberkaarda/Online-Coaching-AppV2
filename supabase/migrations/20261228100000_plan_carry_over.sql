-- =============================================================================
-- 20261228100000_plan_carry_over.sql
--
-- save_workout_plan() rewrites the plan rows from text on every save. Anything that
-- is not in the text (video link, target weight, target RPE, target %1RM) was lost,
-- and publishing a new version also dropped the mesocycles. This version carries
-- both over from the previous active plan.
--
-- Matching key: exercise name (or the raw line when no name could be parsed), case
-- insensitive. A row on the same day wins over the same exercise on another day.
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
      check (video_url is null or (video_url ~ '^https://[^[:space:]]+$' and length(video_url) <= 500));
  end if;
end
$$;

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

  foreach v_client_id in array p_client_ids loop
    if v_client_id is null then
      raise exception 'save_workout_plan: client_id NULL olamaz.' using errcode = '22023';
    end if;

    v_plan_id := null;
    v_prev_id := null;
    v_notes   := null;

    select wp.id, wp.notes
      into v_plan_id, v_notes
      from public.workout_plans wp
     where wp.client_id = v_client_id
       and wp.is_active
     limit 1;

    -- Read before the draft branch deletes the rows.
    select coalesce(jsonb_agg(jsonb_build_object(
             'day',     wpe.day,
             'key',     lower(btrim(coalesce(wpe.name, wpe.raw_line))),
             'video',   wpe.video_url,
             'weight',  wpe.target_weight_kg,
             'rpe',     wpe.target_rpe,
             'percent', wpe.target_percent_1rm
           )), '[]'::jsonb)
      into v_carry
      from public.workout_plan_exercises wpe
     where wpe.plan_id = v_plan_id
       and num_nonnulls(wpe.video_url, wpe.target_weight_kg, wpe.target_rpe, wpe.target_percent_1rm) > 0;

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

    if jsonb_array_length(v_carry) > 0 then
      update public.workout_plan_exercises wpe
         set video_url          = c.video,
             target_weight_kg   = c.weight,
             target_rpe         = c.rpe,
             target_percent_1rm = c.percent
        from (
          select distinct on (t.id) t.id, s.video, s.weight, s.rpe, s.percent
            from public.workout_plan_exercises t
            join jsonb_to_recordset(v_carry)
                 as s(day text, key text, video text, weight numeric, rpe numeric, percent numeric)
              on s.key = lower(btrim(coalesce(t.name, t.raw_line)))
           where t.plan_id = v_plan_id
           order by t.id, (s.day = t.day) desc
        ) c
       where wpe.id = c.id;
    end if;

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

-- DOWN: re-run the save_workout_plan() definition from 20260817210000 and
--   alter table public.workout_plan_exercises drop constraint if exists workout_plan_exercises_video_url_chk;
