'use client'

// Form check (haftalık kilo + poz fotoğrafı) hook'ları.
// Fotoğraflar `form-checks-media` bucket'ında `poses/<uid>-<uuid>.<ext>` yoluna yüklenir;
// storage RLS politikaları tam olarak bu ön eki bekler.
//
// MAHREMİYET: Bucket PRIVATE'tır. Veritabanı kolonları (`front_pose_path`,
// `back_pose_path`) tam URL değil YOL saklar; okuma anında süreli imzalı adres
// üretilir (bkz. `@repo/api-client/storage`).

import type { SupabaseClient } from '@supabase/supabase-js'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { logger } from '@repo/logger'
import { reportFailure } from '../error-text'
import { queryKeyRoots, queryKeys } from '../query/keys'
import { AlreadyHandledError, wrapSupabaseError } from '../query/supabase-error'
import { FORM_CHECK_BUCKET, SIGNED_URL_STALE_TIME_MS, createSignedUrls } from '../storage'
import { useVerifyStoredImage, type VerifyStoredImage } from '../stored-image'
import { useSupabaseClient } from '../context'
import { useNotifier, type Notifier } from '../notify'
import { prepareImageUpload, type ImageBytes } from '../upload-validation'
import type { Database, FormCheck, Tables } from '@repo/types'

/**
 * Form check satırı + poz fotoğrafları için üretilmiş imzalı adresler.
 *
 * `FormCheck` = `Tables<'form_checks'>` olduğu için inceleme alanları
 * (`status`, `coach_feedback`, `reviewed_at`, `reviewed_by` — bkz.
 * 20260817150000_form_check_review.sql) bu tipe ŞEMADAN gelir ve aşağıdaki
 * `select('*')` sorgusuyla otomatik olarak dönüşe dahil olur. Faz 2'nin koç
 * geri bildirim akışı bunları burada hazır bulur.
 */
export interface FormCheckWithUrls extends FormCheck {
  /** `front_pose_path` için imzalı adres; dosya yoksa/erişilemiyorsa `null`. */
  frontPoseSignedUrl: string | null
  /** `back_pose_path` için imzalı adres; dosya yoksa/erişilemiyorsa `null`. */
  backPoseSignedUrl: string | null
}

/**
 * Koç kuyruğu (`status = 'pending'`) için ayrı bir sorgu anahtarı.
 *
 * NOT (dosya sahipliği kısıtı): anahtarlar normalde YALNIZCA ``@repo/api-client/query/keys``
 * içindeki merkezi fabrikadan üretilir (§3.4). Faz 2'nin dört paralel dilimi
 * `src/lib/**`'i PAYLAŞIYOR ve bu dilimin sahiplik listesi o dosyaya dokunmayı
 * yasaklıyor; bu yüzden anahtar burada, `queryKeyRoots.formChecks` ÖN EKİYLE
 * yerel olarak tanımlanır. Ön ek aynı kaldığı için `invalidateQueries({queryKey:
 * queryKeyRoots.formChecks})` bu kaydı da temizler. Faz 2 birleşiminde bu anahtar
 * `queryKeys.pendingFormChecks()` olarak merkezi fabrikaya taşınmalıdır.
 */
/** Title of the notification a client gets for a reviewed form. */
const REVIEW_NOTICE_TITLE = 'Form Check İncelendi'

const PENDING_FORM_CHECKS_KEY = [...queryKeyRoots.formChecks, 'pending'] as const

export function useFormChecks(clientId?: string) {
  const supabase = useSupabaseClient()
  return useQuery({
    queryKey: queryKeys.formChecks(clientId),
    enabled: Boolean(clientId),
    // İmzalı adresler TTL'lidir; kayıt, adres süresi dolmadan (TTL/2) bayatlar.
    staleTime: SIGNED_URL_STALE_TIME_MS,
    queryFn: async (): Promise<FormCheckWithUrls[]> => {
      const { data, error } = await supabase
        .from('form_checks')
        .select('*')
        .eq('client_id', clientId ?? '')
        .order('created_at', { ascending: false })
      if (error) throw wrapSupabaseError(error, { table: 'form_checks', op: 'select' })

      // Tüm yollar TEK istekte imzalanır (fotoğraf başına ayrı istek yok).
      const signed = await createSignedUrls(
        supabase,
        FORM_CHECK_BUCKET,
        data.flatMap((row) => [row.front_pose_path, row.back_pose_path])
      )

      return data.map((row) => ({
        ...row,
        frontPoseSignedUrl: row.front_pose_path ? (signed.get(row.front_pose_path) ?? null) : null,
        backPoseSignedUrl: row.back_pose_path ? (signed.get(row.back_pose_path) ?? null) : null,
      }))
    },
  })
}

/**
 * One form the client is sending. Kept by the caller across retries: the id is made once, so a
 * retry writes the same row. Photos get a new name every time, because a checked file is never
 * replaced; the ones the row does not use are removed.
 */
export interface FormSubmission {
  readonly id: string
  /** Paths that may exist in storage. Bookkeeping of this module. */
  readonly uploaded: Set<string>
  state: 'open' | 'sending' | 'sent'
  abandoned: boolean
}

export function createFormSubmission(): FormSubmission {
  return {
    id: crypto.randomUUID(),
    uploaded: new Set(),
    state: 'open',
    abandoned: false,
  }
}

export interface SubmitFormCheckInput {
  /** Pass the same one again to retry. Without it every call is a form of its own. */
  submission?: FormSubmission
  clientId: string
  currentWeight: number
  frontFile: File | ImageBytes
  backFile?: File | ImageBytes
  notes?: string
}

/**
 * Pozu yükler ve bucket İÇİNDEKİ YOLU döner (tam URL değil — kolonlar yol saklar).
 *
 * Hook DEĞİLDİR, dolayısıyla `useSupabaseClient()` çağıramaz; istemci ADR-0024 Ek-1'deki
 * `storage.ts` deseniyle AÇIK İLK PARAMETRE olarak geçer (çağıran hook onu context'ten alır).
 */
async function uploadPose(
  client: SupabaseClient<Database>,
  verifyStoredImage: VerifyStoredImage,
  clientId: string,
  submission: FormSubmission,
  file: File | ImageBytes
): Promise<string> {
  // Uzantı dosya adından DEĞİL, magic-byte ile tespit edilen gerçek içerikten türetilir (A-21).
  const { body, mime, extension } = await prepareImageUpload(file)
  const path = `poses/${clientId}-${crypto.randomUUID()}.${extension}`
  // Before the request: when its answer is lost, the file may be there all the same.
  submission.uploaded.add(path)

  const { error } = await client.storage
    .from(FORM_CHECK_BUCKET)
    .upload(path, body, { contentType: mime })
  if (error) throw wrapSupabaseError(error)
  await verifyStoredImage(FORM_CHECK_BUCKET, path)

  return path
}

/** Photos of private people must not stay behind. Best effort: a failure is only logged. */
async function removePoses(
  client: SupabaseClient<Database>,
  submission: FormSubmission,
  keep: readonly (string | null)[] = []
): Promise<void> {
  const paths = [...submission.uploaded].filter((path) => !keep.includes(path))
  if (paths.length === 0) return
  try {
    const { error } = await client.storage.from(FORM_CHECK_BUCKET).remove(paths)
    if (error) throw error
    for (const path of paths) submission.uploaded.delete(path)
  } catch (error) {
    logger.warn({ err: String(error) }, 'Form check photos could not be removed')
  }
}

/**
 * Gives up a form that was not sent and removes the photos it uploaded. While a request is on
 * its way nothing is touched; `useSubmitFormCheck` then cleans up if that request fails. The
 * database is asked first, because a form can have arrived although its answer was lost.
 */
export async function abandonFormSubmission(
  client: SupabaseClient<Database>,
  submission: FormSubmission
): Promise<void> {
  submission.abandoned = true
  if (submission.state !== 'open' || submission.uploaded.size === 0) return
  const { data, error } = await client
    .from('form_checks')
    .select('front_pose_path, back_pose_path')
    .eq('id', submission.id)
    .maybeSingle()
  // Reopened, sent again or unknown: leave the photos alone.
  if (error || !submission.abandoned || submission.state !== 'open') return
  await removePoses(client, submission, data ? [data.front_pose_path, data.back_pose_path] : [])
}

/**
 * The row of an earlier attempt that the coach has already answered. It is final: a retry must
 * not replace the photos and values the answer refers to.
 */
async function findReviewed(
  client: SupabaseClient<Database>,
  submission: FormSubmission
): Promise<FormCheck | null> {
  // Nothing was sent before, so there is nothing to find.
  if (submission.uploaded.size === 0) return null
  const { data, error } = await client
    .from('form_checks')
    .select('*')
    .eq('id', submission.id)
    .maybeSingle()
  if (error) throw wrapSupabaseError(error, { table: 'form_checks', op: 'select' })
  return data && data.status !== 'pending' ? data : null
}

type FormCheckRow = Pick<
  Tables<'form_checks'>,
  'client_id' | 'current_weight' | 'front_pose_path' | 'back_pose_path' | 'notes'
>

/** Writes the row once. A second attempt finds the first one and brings it up to date. */
async function writeFormCheck(
  client: SupabaseClient<Database>,
  id: string,
  row: FormCheckRow
): Promise<FormCheck> {
  // İNCELEME ALANLARI BİLEREK GÖNDERİLMEZ (status / coach_feedback /
  // reviewed_at / reviewed_by): `status` kolon varsayılanıyla 'pending'
  // olur, geri kalanı NULL kalır. Danışan bu alanları zaten yazamaz —
  // `form_checks_guard_review` trigger'ı 42501 ile reddeder.
  const { data, error } = await client
    .from('form_checks')
    .insert({ id, ...row })
    .select()
    .single()
  if (!error) return data
  const failure = wrapSupabaseError(error, { table: 'form_checks', op: 'insert' })
  // 23505: the primary key is taken, so an earlier attempt arrived and only its answer was lost.
  if (error.code !== '23505') throw failure

  // The client may have corrected something between the two attempts.
  const { data: updated, error: updateError } = await client
    .from('form_checks')
    .update(row)
    .eq('id', id)
    .eq('client_id', row.client_id)
    .eq('status', 'pending')
    .select()
    .maybeSingle()
  if (updateError) {
    throw wrapSupabaseError(updateError, { table: 'form_checks', op: 'update' })
  }
  if (!updated) throw failure
  return updated
}

export function useSubmitFormCheck() {
  const supabase = useSupabaseClient()
  const verifyStoredImage = useVerifyStoredImage()
  const notify = useNotifier()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      submission = createFormSubmission(),
      clientId,
      currentWeight,
      frontFile,
      backFile,
      notes,
    }: SubmitFormCheckInput): Promise<FormCheck> => {
      submission.state = 'sending'
      let data: FormCheck
      let frontPath: string
      let backPath: string | null
      try {
        const reviewed = await findReviewed(supabase, submission)
        if (reviewed) {
          submission.state = 'sent'
          await removePoses(supabase, submission, [
            reviewed.front_pose_path,
            reviewed.back_pose_path,
          ])
          return reviewed
        }
        frontPath = await uploadPose(supabase, verifyStoredImage, clientId, submission, frontFile)
        backPath = backFile
          ? await uploadPose(supabase, verifyStoredImage, clientId, submission, backFile)
          : null
        data = await writeFormCheck(supabase, submission.id, {
          client_id: clientId,
          current_weight: currentWeight,
          front_pose_path: frontPath,
          back_pose_path: backPath,
          notes: notes ?? null,
        })
      } catch (error) {
        submission.state = 'open'
        if (submission.abandoned) await abandonFormSubmission(supabase, submission)
        throw error
      }
      submission.state = 'sent'
      // Photos of earlier attempts.
      await removePoses(supabase, submission, [frontPath, backPath])

      // Seri (streak) güncellemesi kritik değildir: hata akışı bozmaz, sadece loglanır.
      const { error: rpcError } = await supabase.rpc('increment_streak', { user_id: clientId })
      if (rpcError) {
        logger.warn({ err: rpcError.message }, 'increment_streak RPC başarısız')
      }

      return data
    },
    onSuccess: (_formCheck, { clientId }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.formChecks(clientId) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.profile(clientId) })
      void queryClient.invalidateQueries({ queryKey: queryKeyRoots.lastCheckins })
      // The database copies the form weight to the progress entries.
      void queryClient.invalidateQueries({ queryKey: queryKeyRoots.progressEntries })
      notify.success('Formunuz koçunuza iletildi.')
    },
    onError: (error: Error) => {
      reportFailure(notify, 'Form gönderilemedi', error)
    },
  })
}

/**
 * Koç kuyruğu: TÜM danışanların `status = 'pending'` form check'leri, EN ESKİDEN
 * yeniye (FIFO — kuyrukta en uzun bekleyen ilk sırada). `form_checks_pending_queue_idx`
 * kısmi indeksi (bkz. 20260817150000_form_check_review.sql §7) tam olarak bu
 * sorguyu hedefler.
 *
 * `useFormChecks(clientId)`'ten AYRIDIR: o tek bir danışanın TÜM geçmişini
 * (durum farketmeksizin) döner; bu ise TÜM danışanların yalnızca bekleyenlerini.
 */
export function usePendingFormChecks() {
  const supabase = useSupabaseClient()
  return useQuery({
    queryKey: PENDING_FORM_CHECKS_KEY,
    staleTime: SIGNED_URL_STALE_TIME_MS,
    queryFn: async (): Promise<FormCheckWithUrls[]> => {
      const { data, error } = await supabase
        .from('form_checks')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
      if (error) throw wrapSupabaseError(error, { table: 'form_checks', op: 'select' })

      // Tüm yollar TEK istekte imzalanır (danışan başına ayrı istek yok — N+1 önlenir).
      const signed = await createSignedUrls(
        supabase,
        FORM_CHECK_BUCKET,
        data.flatMap((row) => [row.front_pose_path, row.back_pose_path])
      )

      return data.map((row) => ({
        ...row,
        frontPoseSignedUrl: row.front_pose_path ? (signed.get(row.front_pose_path) ?? null) : null,
        backPoseSignedUrl: row.back_pose_path ? (signed.get(row.back_pose_path) ?? null) : null,
      }))
    },
  })
}

/**
 * Form check 'reviewed' olduğunda bildirim yayınlar. İKİ kanal denenir; hiçbiri
 * çağıranı BLOKE ETMEZ (asıl işlem — `status` güncellemesi — zaten tamamlanmıştır,
 * bkz. `useReviewFormCheck` altındaki "NEDEN BLOKE ETMİYOR" notu).
 *
 * 1) SİSTEM MESAJI (`messages`, `kind='system'`) — plan §4.3'ün istediği ASIL kanal.
 *    Artık `supabase.rpc('post_system_message', ...)` ile yazılır (bkz.
 *    `supabase/migrations/20260817200000_system_message_rpc.sql`,
 *    `supabase/README.md` §4h). Mesaj METNİ İSTEMCİDEN GÖNDERİLMEZ: RPC yalnızca
 *    olay türünü (`'form_check_reviewed'`) ve referansı (`formCheckId`) alır,
 *    metni `form_checks.coach_feedback`'ten SUNUCUDA üretir (AC-05 dersi — bkz.
 *    migration başlığı). `42501` artık BEKLENEN bir sonuç DEĞİLDİR (RPC koç için
 *    açıktır); bir hata alınırsa gerçek bir arızadır ve `logger.error` + görünür
 *    bir uyarı toast'ı ile yüzeye çıkarılır (aşağıya bakınız).
 * 2) BİLDİRİM (`notifications`) — bugün fiilen ÇALIŞAN yol; `CoachUserManagement.tsx`
 *    içindeki `sendCheckinReminder` ile AYNI, halihazırda doğrulanmış deseni kullanır.
 *    "Push Faz 7'de aktifleşecek, şimdi event yayınla" talimatının somut karşılığı
 *    budur: Faz 7'nin `device_push_tokens` + Edge Function'ı bu tabloyu okuyup push
 *    gönderecek şekilde tasarlandı (bkz. active_planprogram.md §10); bugün yalnızca
 *    satır yazılır, gerçek push dispatch'i bu görevin kapsamı DIŞINDADIR. Bu kanalın
 *    metni burada, istemcide üretilir — `notifications_guard_content()` koç yolunu
 *    (`is_coach()`) serbest bırakır (bkz. 20260817180000 §3), yani bu RPC'nin
 *    kapsamı DIŞINDADIR ve değişmedi.
 */
async function publishFormCheckReviewedEvent(
  client: SupabaseClient<Database>,
  // Hook DEĞİL, dolayısıyla `useNotifier()` çağıramaz — bildirim portu, `client` gibi
  // AÇIK PARAMETRE olarak çağıran hook'tan geçer (koşullu hook çağrısı yasak).
  notifier: Notifier,
  {
    formCheckId,
    clientId,
    feedback,
  }: {
    formCheckId: string
    clientId: string
    feedback: string
  },
  missing: ReviewNotices = { message: true, notification: true }
): Promise<void> {
  const trimmed = feedback.trim()
  const text =
    trimmed.length > 0
      ? `Koçunuz form check'inize geri bildirim yazdı: "${trimmed}"`
      : 'Koçunuz form check’inizi inceledi.'

  const { error: messageError } = missing.message
    ? await client.rpc('post_system_message', {
        p_client_id: clientId,
        p_event_type: 'form_check_reviewed',
        p_ref_id: formCheckId,
      })
    : { error: null }
  if (messageError) {
    // BEKLENMEYEN: RPC koç için açık, referans (formCheckId) az önce bu akışın
    // kendisi tarafından 'reviewed' yapıldı. Bir hata alınırsa gerçek bir arızadır
    // (bkz. useReviewFormCheck üzerindeki "NEDEN BLOKE ETMİYOR" notu — asıl işlem
    // zaten tamamlandığı için burada FIRLATILMAZ, ama artık SESSİZCE de yutulmaz).
    logger.error(
      { err: messageError.message, clientId, formCheckId },
      'Form check sistem mesajı (post_system_message RPC) yazılamadı'
    )
    notifier.error('Danışana sistem mesajı gönderilemedi (geri bildirim yine de kaydedildi).')
  }

  if (!missing.notification) return
  const { error: notificationError } = await client.from('notifications').insert({
    client_id: clientId,
    title: REVIEW_NOTICE_TITLE,
    message: text,
  })
  if (notificationError) {
    logger.warn({ err: notificationError.message, clientId }, 'Form check bildirimi yazılamadı')
  }
}

/** What the client still has to be told about a review. */
interface ReviewNotices {
  message: boolean
  notification: boolean
}

/** Time for a first try that is still running to write its notices. */
const NOTICE_GRACE_MS = 2_000

/**
 * Which notices of a stored review never went out. They carry the text of the answer and are
 * newer than the review. When in doubt a notice counts as sent: missing one is better than
 * telling the client twice.
 */
async function findMissingNotices(
  client: SupabaseClient<Database>,
  review: FormCheck
): Promise<ReviewNotices> {
  if (!review.reviewed_at) return { message: false, notification: false }
  const [messages, notifications] = await Promise.all([
    client
      .from('messages')
      .select('message')
      .eq('client_id', review.client_id)
      .eq('kind', 'system')
      .gte('created_at', review.reviewed_at),
    client
      .from('notifications')
      .select('message')
      .eq('client_id', review.client_id)
      .eq('title', REVIEW_NOTICE_TITLE)
      .gte('created_at', review.reviewed_at),
  ])
  if (messages.error) throw wrapSupabaseError(messages.error, { table: 'messages', op: 'select' })
  if (notifications.error) {
    throw wrapSupabaseError(notifications.error, { table: 'notifications', op: 'select' })
  }
  const feedback = review.coach_feedback?.trim() ?? ''
  const isMissing = (rows: readonly { message: string | null }[]): boolean =>
    !rows.some((row) => row.message?.includes(feedback))
  return { message: isMissing(messages.data), notification: isMissing(notifications.data) }
}

/**
 * The page can go away after the review was stored and before the client was told. A repeated
 * send makes up for exactly what is missing. It looks twice, because the first try can still be
 * on its way.
 */
async function completeReviewNotices(
  client: SupabaseClient<Database>,
  notifier: Notifier,
  review: FormCheck
): Promise<void> {
  try {
    let missing = await findMissingNotices(client, review)
    if (!missing.message && !missing.notification) return
    await new Promise((resolve) => setTimeout(resolve, NOTICE_GRACE_MS))
    missing = await findMissingNotices(client, review)
    if (!missing.message && !missing.notification) return
    await publishFormCheckReviewedEvent(
      client,
      notifier,
      {
        formCheckId: review.id,
        clientId: review.client_id,
        feedback: review.coach_feedback ?? '',
      },
      missing
    )
  } catch (error) {
    logger.error(
      { err: error instanceof Error ? error.message : String(error), formCheckId: review.id },
      'Could not check whether the client was told about a review'
    )
    notifier.error('Yanıtın kaydedildi ama danışana bildirim gidip gitmediği kontrol edilemedi.')
  }
}

/** The form took no answer. Fine when it already carries this one, reported otherwise. */
async function findOwnReview(
  client: SupabaseClient<Database>,
  formCheckId: string,
  coachFeedback: string
): Promise<FormCheck> {
  const { data, error } = await client
    .from('form_checks')
    .select('*')
    .eq('id', formCheckId)
    .maybeSingle()
  if (error) throw wrapSupabaseError(error, { table: 'form_checks', op: 'select' })
  if (data?.status === 'reviewed' && data.coach_feedback === coachFeedback) return data
  // Still pending means the update was refused, so another try can work.
  if (data?.status === 'pending') throw new Error('Form güncellenemedi. Yeniden dene.')
  throw new AlreadyHandledError(
    data
      ? 'Bu form daha önce yanıtlanmış. Yeni yanıtın gönderilmedi.'
      : 'Bu form artık yok. Yanıtın gönderilmedi.'
  )
}

export interface ReviewFormCheckInput {
  formCheckId: string
  clientId: string
  coachFeedback: string
}

/**
 * Koç geri bildirimi: `form_checks` -> `status='reviewed'` + `coach_feedback`.
 * `reviewed_at` / `reviewed_by` İSTEMCİDEN GÖNDERİLMEZ — SUNUCUDA doldurulur
 * (`form_checks_guard_review` trigger'ı, bkz. 20260817150000_form_check_review.sql §6).
 *
 * NEDEN `publishFormCheckReviewedEvent` HATASI BU MUTASYONU BLOKE ETMEZ:
 * asıl işlem (`status='reviewed'` yazımı) yukarıdaki `update` ile ZATEN
 * TAMAMLANMIŞTIR ve geri alınmaz (tasarım gereği — form check inceleme kararı
 * sistem mesajından bağımsız bir gerçektir). Bildirim RPC'si (`post_system_message`)
 * BAŞARISIZ olursa mutasyonu `throw` ile reddetmek YANLIŞ bir sinyal verirdi:
 * `onError` "Geri bildirim gönderilemedi" derdi ama geri bildirim ZATEN
 * kaydedilmişti — koç muhtemelen TEKRAR denerdi (zararsız ama kafa karıştırıcı).
 * Bunun yerine hata `publishFormCheckReviewedEvent` içinde loglanır VE ayrı,
 * görünür bir `notify.error` ile bildirilir (artık 42501 BEKLENMEDİĞİ için
 * sessizce yutulmaz) — koç gerçek durumu (inceleme kaydedildi, bildirim
 * gitmedi) doğru öğrenir.
 */
export function useReviewFormCheck() {
  const supabase = useSupabaseClient()
  const notify = useNotifier()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      formCheckId,
      clientId,
      coachFeedback,
    }: ReviewFormCheckInput): Promise<FormCheck> => {
      const { data, error } = await supabase
        .from('form_checks')
        .update({ status: 'reviewed', coach_feedback: coachFeedback })
        .eq('id', formCheckId)
        // An answer that is already there is never replaced: not by a second screen and not
        // by a send that is repeated because its first answer was lost.
        .eq('status', 'pending')
        .select()
        .maybeSingle()
      if (error) throw wrapSupabaseError(error, { table: 'form_checks', op: 'update' })
      if (!data) {
        const review = await findOwnReview(supabase, formCheckId, coachFeedback)
        await completeReviewNotices(supabase, notify, review)
        return review
      }

      await publishFormCheckReviewedEvent(supabase, notify, {
        formCheckId,
        clientId,
        feedback: coachFeedback,
      })

      return data
    },
    onSuccess: (_data, { clientId }) => {
      void queryClient.invalidateQueries({ queryKey: PENDING_FORM_CHECKS_KEY })
      void queryClient.invalidateQueries({ queryKey: queryKeys.coachQueue() })
      void queryClient.invalidateQueries({ queryKey: queryKeys.formChecks(clientId) })
      notify.success('Geri bildirim danışana iletildi.')
    },
    onError: (error: Error, { clientId }) => {
      if (error instanceof AlreadyHandledError) {
        void queryClient.invalidateQueries({ queryKey: PENDING_FORM_CHECKS_KEY })
        void queryClient.invalidateQueries({ queryKey: queryKeys.coachQueue() })
        void queryClient.invalidateQueries({ queryKey: queryKeys.formChecks(clientId) })
        notify.info(error.message)
        return
      }
      reportFailure(notify, 'Geri bildirim gönderilemedi', error)
    },
  })
}

/** Danışan id'si -> son form check tarihi (ISO). Koç panelinde takip için. */
export function useLastCheckins() {
  const supabase = useSupabaseClient()
  return useQuery({
    queryKey: queryKeys.lastCheckins(),
    queryFn: async (): Promise<Record<string, string>> => {
      const { data, error } = await supabase
        .from('form_checks')
        .select('client_id, created_at')
        .order('created_at', { ascending: false })
      if (error) throw wrapSupabaseError(error, { table: 'form_checks', op: 'select' })

      const lastByClient: Record<string, string> = {}
      for (const row of data) {
        // Sonuç azalan sırada geldiği için ilk görülen kayıt en yenisidir.
        if (!lastByClient[row.client_id]) {
          lastByClient[row.client_id] = row.created_at
        }
      }
      return lastByClient
    },
  })
}
