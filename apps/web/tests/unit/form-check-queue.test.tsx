// Faz 2e — koç form check kuyruğu (@repo/api-client/hooks/useFormChecks: usePendingFormChecks,
// useReviewFormCheck) + danışan gönderim sözleşmesi (useSubmitFormCheck).
//
// Üç senaryo (bkz. görev talimatı):
//   1) Kuyruk yalnızca `status = 'pending'` gösterir — sorgu doğru filtreyle atılır.
//   2) Koç geri bildirimi `form_checks`'i `reviewed`'a çevirir; `reviewed_at`/
//      `reviewed_by` İSTEMCİDEN GÖNDERİLMEZ (yalnızca `status`/`coach_feedback`).
//   3) Danışanın gönderimi (`useSubmitFormCheck`) inceleme alanlarını
//      (`status`/`coach_feedback`/`reviewed_at`/`reviewed_by`) HİÇ GÖNDERMEZ —
//      gerçek trigger (`form_checks_guard_review`, 42501) yalnızca canlı DB'de
//      test edilebilir (bkz. `supabase/tests/rls.test.sql`); burada doğrulanan,
//      istemcinin bu alanları hiç DENEMEDİĞİdir.

import { createElement } from 'react'
import type { ReactNode } from 'react'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Faz 4.5 commit 5 (ADR-0024): Supabase istemcisi artık modül singleton'ı DEĞİL — hook'lar
// onu `<SupabaseClientProvider>`'dan alıyor. Bu yüzden `vi.mock('@/lib/supabase/client', ...)`
// KALKTI; sahte istemci sıradan bir nesne olarak kurulup sarmalayıcıyla enjekte ediliyor.
const fromMock = vi.fn()
const rpcMock = vi.fn()
const uploadMock = vi.fn()

// `importOriginal` spread'i ZORUNLU: `apps/web/src/lib/logger.ts` (ErrorBoundary üzerinden
// bileşen ağacına giriyor) bu paketten `createConsoleLogger`/`maskForConsole`/`REDACT_PATHS`
// import ediyor — yalnızca `logger` döndüren bir mock o modülü yüklenemez hâle getirirdi.
vi.mock('@repo/logger', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/logger')>()),
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

// Gerçek magic-byte doğrulaması bu testin kapsamı dışında
// (tests/unit/upload-validation.test.ts zaten kapsıyor); sabit bir sonuç dönülür.
vi.mock('@repo/api-client/upload-validation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client/upload-validation')>()),
  prepareImageUpload: vi.fn(async (body: File) => ({ body, mime: 'image/png', extension: 'png' })),
}))

// `createSignedUrls` gerçek storage isteği atmaz; hangi yolların imzalandığını
// ve dönen adresleri testin kendisi kontrol eder.
const createSignedUrlsMock = vi.fn()
vi.mock('@repo/api-client/storage', () => ({
  FORM_CHECK_BUCKET: 'form-checks-media',
  SIGNED_URL_STALE_TIME_MS: 1_800_000,
  createSignedUrls: (...args: unknown[]) => createSignedUrlsMock(...args),
}))

// The server check has its own tests (stored-image.test.ts).
vi.mock('@repo/api-client/stored-image', () => ({ useVerifyStoredImage: () => async () => {} }))

import { SupabaseClientProvider } from '@repo/api-client/context'
import {
  usePendingFormChecks,
  useReviewFormCheck,
  useSubmitFormCheck,
} from '@repo/api-client/hooks/useFormChecks'
import { AlreadyHandledError } from '@repo/api-client/query/supabase-error'
import { logger } from '@repo/logger'

import { asSupabaseClient } from './test-utils'

const supabase = asSupabaseClient({
  from: fromMock,
  rpc: rpcMock,
  storage: { from: vi.fn(() => ({ upload: uploadMock })) },
})

const COACH_ID = 'coach-11111111-1111-4111-8111-111111111111'
const CLIENT_ID = 'client-2222222-2222-4222-8222-222222222222'

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(
      SupabaseClientProvider,
      { client: supabase },
      createElement(QueryClientProvider, { client: queryClient }, children)
    )
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  createSignedUrlsMock.mockResolvedValue(new Map())
})

describe('usePendingFormChecks — koç kuyruğu', () => {
  it('yalnızca status=pending filtresiyle sorgular ve dönen satırları imzalı adresle döner', async () => {
    const pendingRow = {
      id: 'fc-pending-1',
      client_id: CLIENT_ID,
      current_weight: 82.4,
      front_pose_path: 'poses/front.jpg',
      back_pose_path: null,
      notes: null,
      created_at: '2026-08-10T09:00:00.000Z',
      status: 'pending',
      coach_feedback: null,
      reviewed_at: null,
      reviewed_by: null,
    }

    const orderMock = vi.fn().mockResolvedValue({ data: [pendingRow], error: null })
    const eqMock = vi.fn(() => ({ order: orderMock }))
    const selectMock = vi.fn(() => ({ eq: eqMock }))
    fromMock.mockImplementation((table: string) => {
      if (table === 'form_checks') return { select: selectMock }
      throw new Error(`beklenmeyen tablo: ${table}`)
    })
    createSignedUrlsMock.mockResolvedValue(
      new Map([['poses/front.jpg', 'https://signed/front.jpg']])
    )

    const { result } = renderHook(() => usePendingFormChecks(), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    // Sorgu gerçekten `status = 'pending'` ile filtrelenmiş — kuyruk reviewed
    // kayıtları döndürecek bir sorgu YAZMAZ.
    expect(selectMock).toHaveBeenCalledWith('*')
    expect(eqMock).toHaveBeenCalledWith('status', 'pending')
    expect(orderMock).toHaveBeenCalledWith('created_at', { ascending: true })

    expect(result.current.data).toHaveLength(1)
    expect(result.current.data?.[0]?.status).toBe('pending')
    expect(result.current.data?.[0]?.frontPoseSignedUrl).toBe('https://signed/front.jpg')
    expect(result.current.data?.[0]?.backPoseSignedUrl).toBeNull()
  })

  it('kuyruk boşsa (bekleyen yok) boş dizi döner, imzalama isteği atılmaz', async () => {
    const orderMock = vi.fn().mockResolvedValue({ data: [], error: null })
    const eqMock = vi.fn(() => ({ order: orderMock }))
    const selectMock = vi.fn(() => ({ eq: eqMock }))
    fromMock.mockImplementation(() => ({ select: selectMock }))

    const { result } = renderHook(() => usePendingFormChecks(), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
    expect(createSignedUrlsMock).toHaveBeenCalledWith(supabase, 'form-checks-media', [])
  })
})

describe("useReviewFormCheck — koç geri bildirimi reviewed'a çevirir", () => {
  // Sistem mesajı artık `.from('messages').insert()` DEĞİL, `SECURITY DEFINER`
  // `post_system_message` RPC'si ile yazılır (bkz. useFormChecks.ts §
  // publishFormCheckReviewedEvent). `rpcMock` her çağrıda çözümlenmiş bir değer
  // dönmelidir — aksi hâlde `{ error }` destructure edilirken `undefined` patlar.
  function wireReviewChain(
    returnedRow: Record<string, unknown> | null,
    storedRow: Record<string, unknown> | null = null,
    /** Texts the client already got since the review. */
    sent: { messages: string[]; notifications: string[] } = { messages: [], notifications: [] }
  ) {
    const updated = {
      eq: vi.fn(),
      select: () => ({ maybeSingle: async () => ({ data: returnedRow, error: null }) }),
    }
    const eqMock = updated.eq.mockReturnValue(updated)
    const updateMock = vi.fn(() => updated)
    const stored = {
      eq: () => stored,
      maybeSingle: async () => ({ data: storedRow, error: null }),
    }

    const notificationsInsertMock = vi.fn().mockResolvedValue({ error: null })

    fromMock.mockImplementation((table: string) => {
      if (table === 'form_checks') return { update: updateMock, select: () => stored }
      if (table === 'messages' || table === 'notifications') {
        const rows = {
          eq: () => rows,
          gte: async () => ({ data: sent[table].map((message) => ({ message })), error: null }),
        }
        return { insert: notificationsInsertMock, select: () => rows }
      }
      throw new Error(`beklenmeyen tablo: ${table}`)
    })

    return { updateMock, eqMock, notificationsInsertMock }
  }

  it('yalnızca status + coach_feedback günceller — reviewed_at/reviewed_by İSTEMCİDEN GÖNDERİLMEZ', async () => {
    const { updateMock, eqMock, notificationsInsertMock } = wireReviewChain({
      id: 'fc-1',
      client_id: CLIENT_ID,
      status: 'reviewed',
      coach_feedback: 'Dirseklerini daha az kilitle.',
      reviewed_at: '2026-08-17T12:00:00.000Z',
      reviewed_by: COACH_ID,
    })
    rpcMock.mockResolvedValue({ error: null })

    const { result } = renderHook(() => useReviewFormCheck(), { wrapper: createWrapper() })
    result.current.mutate({
      formCheckId: 'fc-1',
      clientId: CLIENT_ID,
      coachFeedback: 'Dirseklerini daha az kilitle.',
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    // TAM OLARAK bu iki alan — reviewed_at/reviewed_by İÇERMEZ (sunucu trigger'ı dolduracak).
    expect(updateMock).toHaveBeenCalledWith({
      status: 'reviewed',
      coach_feedback: 'Dirseklerini daha az kilitle.',
    })
    expect(eqMock).toHaveBeenCalledWith('id', 'fc-1')
    // Only a form that still waits takes an answer.
    expect(eqMock).toHaveBeenCalledWith('status', 'pending')
    expect(result.current.data?.status).toBe('reviewed')

    // Sistem mesajı artık RPC ile denenir (bilinçli best-effort — bkz. useFormChecks.ts yorumu).
    // Mesaj metni İSTEMCİDEN GÖNDERİLMEZ: RPC yalnızca olay türü + referansı alır.
    expect(rpcMock).toHaveBeenCalledWith('post_system_message', {
      p_client_id: CLIENT_ID,
      p_event_type: 'form_check_reviewed',
      p_ref_id: 'fc-1',
    })
    // Bildirim kanalı çalışır (bugünkü "push event yayınla" karşılığı).
    expect(notificationsInsertMock).toHaveBeenCalledWith(
      expect.objectContaining({ client_id: CLIENT_ID })
    )
  })

  it('sistem mesajı RPC hata dönse bile inceleme BAŞARILI sayılır (bloke etmez)', async () => {
    wireReviewChain({
      id: 'fc-1',
      client_id: CLIENT_ID,
      status: 'reviewed',
      coach_feedback: 'Harika form.',
      reviewed_at: '2026-08-17T12:00:00.000Z',
      reviewed_by: COACH_ID,
    })
    rpcMock.mockResolvedValue({ error: { message: 'unexpected failure', code: '500' } })

    const { result } = renderHook(() => useReviewFormCheck(), { wrapper: createWrapper() })
    result.current.mutate({
      formCheckId: 'fc-1',
      clientId: CLIENT_ID,
      coachFeedback: 'Harika form.',
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.isError).toBe(false)
    // RPC artık 42501'i "beklenen" saymıyor — bir hata gerçek bir arızadır ve
    // `logger.error` ile yüzeye çıkar (bkz. useFormChecks.ts "NEDEN BLOKE ETMİYOR" notu).
    expect(logger.error).toHaveBeenCalled()
  })

  const review = (
    storedRow: Record<string, unknown> | null,
    sent?: { messages: string[]; notifications: string[] }
  ) => {
    const wired = wireReviewChain(null, storedRow, sent)
    rpcMock.mockResolvedValue({ error: null })
    const { result } = renderHook(() => useReviewFormCheck(), { wrapper: createWrapper() })
    result.current.mutate({ formCheckId: 'fc-1', clientId: CLIENT_ID, coachFeedback: 'Harika.' })
    return { ...wired, result }
  }
  const OWN_REVIEW = {
    id: 'fc-1',
    client_id: CLIENT_ID,
    status: 'reviewed',
    coach_feedback: 'Harika.',
    reviewed_at: '2026-08-17T12:00:00.000Z',
  }
  const NOTICE = 'Koçunuz form check\'inize geri bildirim yazdı: "Harika."'

  it('a repeated send finds its own answer and tells the client nothing twice', async () => {
    const { result, notificationsInsertMock } = review(OWN_REVIEW, {
      messages: [NOTICE],
      notifications: [NOTICE],
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(rpcMock).not.toHaveBeenCalled()
    expect(notificationsInsertMock).not.toHaveBeenCalled()
  })

  it.each([
    ['nothing went out', { messages: [], notifications: [] }, 1, 1],
    ['only the message went out', { messages: [NOTICE], notifications: [] }, 0, 1],
    ['the notices belong to other forms', { messages: ['"Eh."'], notifications: ['"Eh."'] }, 1, 1],
  ])('a repeated send makes up for the notices when %s', async (_case, sent, messages, pushes) => {
    const { result, notificationsInsertMock } = review(OWN_REVIEW, sent)
    await waitFor(() => expect(result.current.isSuccess).toBe(true), { timeout: 4_000 })
    expect(rpcMock).toHaveBeenCalledTimes(messages)
    expect(notificationsInsertMock).toHaveBeenCalledTimes(pushes)
  })

  it('does not replace an answer that was given elsewhere', async () => {
    const { result } = review({ id: 'fc-1', status: 'reviewed', coach_feedback: 'Başka.' })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toBeInstanceOf(AlreadyHandledError)
    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('a refused update of a waiting form stays an ordinary failure', async () => {
    const { result } = review({ id: 'fc-1', status: 'pending', coach_feedback: null })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).not.toBeInstanceOf(AlreadyHandledError)
  })
})

describe('useSubmitFormCheck — danışan inceleme alanlarını GÖNDERMEZ', () => {
  it('insert payload’ında status/coach_feedback/reviewed_at/reviewed_by hiç YOKTUR', async () => {
    uploadMock.mockResolvedValue({ error: null })
    const insertedRow = {
      id: 'fc-new',
      client_id: CLIENT_ID,
      current_weight: 80,
      front_pose_path: 'poses/x.jpg',
      back_pose_path: null,
      notes: 'Yeni form',
      created_at: '2026-08-17T08:00:00.000Z',
      status: 'pending',
      coach_feedback: null,
      reviewed_at: null,
      reviewed_by: null,
    }
    const singleMock = vi.fn().mockResolvedValue({ data: insertedRow, error: null })
    const selectMock = vi.fn(() => ({ single: singleMock }))
    const insertMock = vi.fn((_payload: Record<string, unknown>) => ({ select: selectMock }))
    fromMock.mockImplementation((table: string) => {
      if (table === 'form_checks') return { insert: insertMock }
      throw new Error(`beklenmeyen tablo: ${table}`)
    })
    rpcMock.mockResolvedValue({ error: null })

    const frontFile = new File(['x'], 'front.png', { type: 'image/png' })
    const { result } = renderHook(() => useSubmitFormCheck(), { wrapper: createWrapper() })
    result.current.mutate({
      clientId: CLIENT_ID,
      currentWeight: 80,
      frontFile,
      notes: 'Yeni form',
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(insertMock).toHaveBeenCalledTimes(1)
    const payload = insertMock.mock.calls[0]?.[0]
    expect(payload).not.toBeUndefined()
    expect(payload).not.toHaveProperty('status')
    expect(payload).not.toHaveProperty('coach_feedback')
    expect(payload).not.toHaveProperty('reviewed_at')
    expect(payload).not.toHaveProperty('reviewed_by')
    // Yalnızca danışanın yazma yetkisi olan alanlar gönderilir.
    expect(payload).toEqual(
      expect.objectContaining({
        client_id: CLIENT_ID,
        current_weight: 80,
        front_pose_path: expect.any(String),
        back_pose_path: null,
        notes: 'Yeni form',
      })
    )
  })
})
