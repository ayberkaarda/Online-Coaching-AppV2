-- =============================================================================
-- 20261228140000_approve_pending_only.sql
--
-- approve_program() accepted a program that was already approved. Two screens, or a send that
-- was repeated after a lost answer, published the plan twice and told the client twice.
--
-- The approval is now taken first and only while it is pending, in one statement. Anything
-- else stops with PT409 before a plan or a notification is written. The rest of the function
-- is the definition of 20260819090000: signature, SECURITY INVOKER, search path, messages
-- and grants are the same.
--
-- Idempotent: create or replace. DOWN is at the end of the file.
-- =============================================================================

create or replace function public.approve_program(
  p_approval_id uuid,
  p_client_id   uuid,
  p_plan        jsonb
)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  -- #########################################################################
  -- # BİLDİRİM METNİNİN TEK SAHİBİ ARTIK BURASIDIR.                          #
  -- # Metin `useApproveProgram` içinden KALDIRILDI (eskiden istemci string'i  #
  -- # idi). `submit_program_for_approval()` gövdesindeki                      #
  -- # `c_coach_notification` sabitiyle AYNI desen: şablon SUNUCUDA yaşar.     #
  -- # Metin BİREBİR korunmuştur; değiştirmek isteyen YALNIZCA burayı değiştirir.
  -- #########################################################################
  c_client_notification constant text :=
    'Koçun yeni antrenman programını onayladı. Artık kullanabilirsin.';

  v_owner  uuid;
  v_status public.approval_status;
  v_saved  integer;
  v_rows   integer;
begin
  -- --- 1a) Girdi ------------------------------------------------------------
  if p_approval_id is null or p_client_id is null then
    raise exception 'approve_program: p_approval_id ve p_client_id zorunludur.'
      using errcode = '22023';
  end if;
  -- `p_plan`ın biçim doğrulaması (JSON nesnesi + geçerli gün anahtarları)
  -- BİLEREK TEKRARLANMAZ: tek sahibi `save_workout_plan()`tır ve kopyalanırsa
  -- iki doğrulayıcı zamanla sessizce ayrışır.

  -- --- 1b) ONAY SATIRI ------------------------------------------------------
  --     Önce GÖRÜNÜRLÜK probu: "kayıt yok" ile "yetkin yok"u AYRI hatalara
  --     ayırabilmek için. RLS (`program_approvals_select`) koça hepsini,
  --     danışana yalnızca kendi satırlarını gösterir.
  select pa.client_id into v_owner
    from public.program_approvals pa
   where pa.id = p_approval_id;

  if not found then
    raise exception 'approve_program: onay kaydı bulunamadı (id=%). Kayıt silinmiş olabilir ya da görme yetkiniz yok.', p_approval_id
      using errcode = 'P0002';   -- no_data_found
  end if;

  --     EŞLEŞME KAPISI: plan p_client_id'ye YAZILACAK; onay BAŞKA bir danışana
  --     aitse yanlış kişinin programını onaylamış olurduk. Bu kontrol olmadan
  --     iki uuid'nin yer değiştirmesi SESSİZCE yanlış veri üretirdi.
  if v_owner is distinct from p_client_id then
    raise exception 'approve_program: onay kaydı (id=%) bu danışana ait değil (kaydın sahibi %, gönderilen %).',
      p_approval_id, v_owner, p_client_id
      using errcode = '22023';
  end if;

  --     `reviewed_by` / `reviewed_at` GÖNDERİLMEZ: trigger doldurur (AC-07).
  --
  --     Only a pending row changes. A second call waits for the row lock of the first one,
  --     then finds the new status and changes nothing, so a program is published once.
  update public.program_approvals
     set status = 'approved'::public.approval_status
   where id = p_approval_id
     and status = 'pending'::public.approval_status;
  get diagnostics v_rows = row_count;

  if v_rows is distinct from 1 then
    -- Read again: the status may have changed while this call waited for the lock.
    select pa.status into v_status
      from public.program_approvals pa
     where pa.id = p_approval_id;

    if v_status is distinct from 'pending'::public.approval_status then
      raise exception 'Bu program artık onay beklemiyor, daha önce karara bağlanmış.'
        using errcode = 'PT409';   -- PostgREST answers 409; the client recognises the code
    end if;

    -- Satırı GÖRÜYORUZ (§1b geçti) ama GÜNCELLEYEMİYORUZ: tek sebebi
    -- `program_approvals_update_coach` politikasıdır -> çağıran koç değil.
    raise exception 'approve_program: onay kaydı güncellenemedi (id=%). Programı yalnızca koç onaylayabilir.', p_approval_id
      using errcode = '42501';
  end if;

  -- --- 1c) PLAN -------------------------------------------------------------
  --     Mantık KOPYALANMIYOR: `save_workout_plan()` ÇAĞRILIYOR. O fonksiyon
  --     versiyonlama/yayınlama kurallarının (taslak mı, yayın mı, arşiv
  --     satırları korunur mu) TEK sahibidir; gövdesini buraya taşımak ikinci
  --     bir plan yazıcısı üretirdi. SECURITY INVOKER olduğu için RLS bu
  --     çağrıda da ÇAĞIRANA uygulanır.
  v_saved := public.save_workout_plan(array[p_client_id], p_plan);
  if v_saved is distinct from 1 then
    raise exception 'approve_program: plan yazılamadı — save_workout_plan % danışan bildirdi, beklenen 1.', v_saved
      using errcode = '22023';
  end if;

  -- --- 1d) DANIŞANA BİLDİRİM ------------------------------------------------
  --     `title` gönderilmez (NULL kalır) — eski istemci de göndermiyordu ve
  --     bildirim listesi bu akışta başlık kullanmıyor.
  insert into public.notifications (client_id, message)
  values (p_client_id, c_client_notification);
  get diagnostics v_rows = row_count;

  if v_rows is distinct from 1 then
    raise exception 'approve_program: danışana bildirim yazılamadı (danışan=%).', p_client_id
      using errcode = '42501';
  end if;
end;
$$;

comment on function public.approve_program(uuid, uuid, jsonb)
  is 'Koçun program onayı: planı yazar (save_workout_plan), onay satırını ''approved'' yapar ve danışana bildirim atar — ÜÇÜ TEK TRANSAKSİYONDA (B-019). SECURITY INVOKER: yetki modeli DEĞİŞMEZ, üç yazma da çağıranın kimliğiyle ve RLS açıkken yapılır. reviewed_by/reviewed_at''i program_approvals_guard_review() trigger''ı sunucuda doldurur. Bildirim metninin TEK sahibi bu gövdedir.';

revoke all     on function public.approve_program(uuid, uuid, jsonb) from public;
grant  execute on function public.approve_program(uuid, uuid, jsonb) to authenticated, service_role;

do $$
begin
  if (select p.prosecdef from pg_proc p
       where p.oid = 'public.approve_program(uuid, uuid, jsonb)'::regprocedure) then
    raise exception 'approve_program must stay SECURITY INVOKER.';
  end if;
  if has_function_privilege('anon', 'public.approve_program(uuid, uuid, jsonb)', 'EXECUTE') then
    raise exception 'approve_program must not be open to anon.';
  end if;
end
$$;

-- DOWN:
--   Run section 1 of 20260819090000_approve_program_atomic.sql again. It replaces this
--   definition with the one that does not look at the status.
