-- =============================================================================
-- 20261228150000_one_pending_program_and_late_sets.sql
--
-- 1. submit_program_for_approval() took a second program while one was waiting. Two open tabs
--    made two approvals and two notifications. The second call now stops with PT409. The rest
--    of the function is the definition of 20260817180000.
-- 2. workout_logs_guard_plan_exercise() refused a set whose exercise was removed from the plan
--    during the workout, and the whole workout could not be saved. The set is now kept without
--    the link. A row of another client's plan is still refused (42501).
--
-- Signatures, SECURITY DEFINER, search paths and grants are the same. Rows that are already
-- there do not change. Idempotent: create or replace. DOWN is at the end of the file.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.submit_program_for_approval(p_client_id uuid, p_workout_data jsonb)
 RETURNS program_approvals
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  -- #########################################################################
  -- # ŞABLON METNİN **TEK** SAHİBİ BURASIDIR.                               #
  -- # 20260817160200 §2'deki `c_client_to_coach_messages` dizisi bu          #
  -- # migration ile SÖKÜLMÜŞTÜR; `src/hooks/useProgramApprovals.ts` artık    #
  -- # hiçbir bildirim metni İÇERMEZ. Metni değiştirmek için YALNIZCA burayı  #
  -- # değiştirin — eşlenik tutulması gereken ikinci bir kopya YOKTUR.        #
  -- #########################################################################
  c_coach_notification constant text := '🔔 Yeni bir antrenman programı onayınıza sunuldu.';

  v_actor    uuid := auth.uid();
  v_approval public.program_approvals;
  v_notified integer := 0;
begin
  -- --- 1a) Oturum zorunlu ---------------------------------------------------
  --     `anon`'a zaten EXECUTE verilmiyor (§1d), bu dal savunma derinliğidir:
  --     service_role / psql gibi oturumsuz bağlamlar da bu RPC'yi kullanmamalı;
  --     onların RLS'siz doğrudan INSERT yolu zaten vardır.
  if v_actor is null then
    raise exception 'submit_program_for_approval: oturum gerekli (auth.uid() bos).'
      using errcode = '42501';
  end if;

  -- --- 1b) SAHİPLİK: yalnızca KENDİ adına ----------------------------------
  --     SECURITY DEFINER RLS'i baypas ettiği için `program_approvals_insert`
  --     politikasının (`client_id = auth.uid()`) yerini BU KONTROL alır.
  --     Kaldırılırsa herhangi bir danışan BAŞKASI adına onay talebi açabilir.
  if p_client_id is null or p_client_id <> v_actor then
    raise exception 'submit_program_for_approval: yalnizca kendi adiniza program gonderebilirsiniz.'
      using errcode = '42501';
  end if;

  -- --- 1c) Girdi biçimi -----------------------------------------------------
  --     `save_workout_plan()` ile aynı sözleşme: plan bir JSON NESNESİ olmalı.
  --     Gün anahtarı doğrulaması BİLİNÇLİ olarak YAPILMAZ: `workout_data` bir
  --     TASLAK arşividir (koç onaylarken `parseWorkoutPlan` ile normalize edip
  --     `save_workout_plan()`'a verir ve KATI doğrulama ORADA yapılır). Burada
  --     katı davranmak, eski/kısmi taslakların gönderilmesini engellerdi.
  if p_workout_data is null or jsonb_typeof(p_workout_data) <> 'object' then
    raise exception 'submit_program_for_approval: p_workout_data bir JSON nesnesi olmalidir.'
      using errcode = '22023';
  end if;

  -- --- One program waits at a time ------------------------------------------
  --     The lock makes a second call from another tab wait, then it sees the first row.
  perform pg_advisory_xact_lock(hashtextextended('program_approval:' || p_client_id::text, 0));
  if exists (
    select 1 from public.program_approvals pa
     where pa.client_id = p_client_id
       and pa.status = 'pending'::public.approval_status
  ) then
    raise exception 'Koçunun onayını bekleyen bir programın zaten var. O karara bağlanınca yenisini gönderebilirsin.'
      using errcode = 'PT409';   -- PostgREST answers 409; the client recognises the code
  end if;

  -- --- 1d) Onay satırı ------------------------------------------------------
  --     `status` SABİT 'pending'; `reviewed_*` HİÇ gönderilmez. Yukarıdaki
  --     kutuda anlatıldığı gibi `program_approvals_guard_review()` trigger'ı
  --     bu INSERT'te de ateşlenir ve bu üç alanı DOĞRULAR.
  insert into public.program_approvals (client_id, workout_data, status)
  values (p_client_id, p_workout_data, 'pending'::public.approval_status)
  returning * into v_approval;

  -- --- 1e) Koça bildirim ----------------------------------------------------
  --     KOÇ SUNUCUDA ÇÖZÜLÜR, İSTEMCİDEN GELMEZ. Eski akışta hedef id
  --     istemciden (`coachId ?? clientId`) geliyordu; koç bulunamazsa bildirim
  --     danışanın KENDİSİNE düşüyordu — koç haberdar olmuyordu ve kimse fark
  --     etmiyordu. Artık `role='coach'` olan TÜM profillere yazılır (bugün tek
  --     koç var; çok koçlu modele geçilirse kod değişmeden doğru çalışır).
  --
  --     `title` BİLEREK NULL bırakılır: uygulama bu bildirimde başlık
  --     kullanmıyor ve `notifications_guard_content()`'in eski şablon kuralı da
  --     NULL şart koşuyordu — davranış birebir korunur.
  insert into public.notifications (client_id, title, message)
  select p.id, null, c_coach_notification
    from public.profiles p
   where p.role = 'coach'::public.user_role;
  get diagnostics v_notified = row_count;

  -- Koç yoksa onay kaydı YİNE DE oluşur (WorkoutTab.tsx:187 yorumundaki mevcut
  -- sözleşme: "Bildirim koça gider; koç bulunamazsa onay kaydı yine de
  -- oluşturulur"). Sessiz kalmak yerine sunucu günlüğüne uyarı düşülür.
  if v_notified = 0 then
    raise warning 'submit_program_for_approval: role=coach profil bulunamadi; onay kaydi olusturuldu ama bildirim yazilmadi (danisan=%).', p_client_id;
  end if;

  return v_approval;
end;
$function$;

CREATE OR REPLACE FUNCTION public.workout_logs_guard_plan_exercise()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_owner uuid;
begin
  if new.plan_exercise_id is null then
    return new;
  end if;

  select wp.client_id
    into v_owner
    from public.workout_plan_exercises wpe
    join public.workout_plans wp on wp.id = wpe.plan_id
   where wpe.id = new.plan_exercise_id;

  if v_owner is null then
    -- The coach removed this exercise while the client was training. The set itself is real,
    -- so it is kept without the link, exactly as ON DELETE SET NULL does with older sets.
    new.plan_exercise_id := null;
    return new;
  end if;

  if v_owner is distinct from new.client_id then
    raise exception 'workout_logs: plan_exercise_id BASKA bir danisanin planina ait (log sahibi %, plan sahibi %).', new.client_id, v_owner
      using errcode = '42501';
  end if;

  return new;
end;
$function$;

do $$
begin
  if has_function_privilege('anon', 'public.submit_program_for_approval(uuid, jsonb)', 'EXECUTE') then
    raise exception 'submit_program_for_approval must not be open to anon.';
  end if;
end
$$;

-- DOWN:
--   Run the definitions of submit_program_for_approval() in 20260817180000 and of
--   workout_logs_guard_plan_exercise() in 20260817190000 again.
