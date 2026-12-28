// The weekly form of the client: checks before sending, one submission per form on the screen,
// and the history with the coach's answers.

import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  abandonFormSubmission,
  useFormChecks,
  useProgressTrend,
  useSubmitFormCheck,
  type FormCheckWithUrls,
  type SubmitFormCheckInput,
} from '@repo/api-client'
import { validateImageFile } from '@repo/api-client/upload-validation'

import { FormChecks } from '@/components/client/progress/FormChecks'

import {
  asSupabaseClient,
  renderWithProviders,
  screen,
  userEvent,
  waitFor,
  within,
} from '../test-utils'

vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  abandonFormSubmission: vi.fn(),
  useFormChecks: vi.fn(),
  useProgressTrend: vi.fn(),
  useSubmitFormCheck: vi.fn(),
}))
vi.mock('@repo/api-client/upload-validation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client/upload-validation')>()),
  validateImageFile: vi.fn(),
}))
vi.mock('@/lib/activity/emit', () => ({ recordActivityEvent: vi.fn() }))

const mutate = vi.fn()
const photo = new File(['x'], 'pose.png', { type: 'image/png' })

const form = (overrides: Partial<FormCheckWithUrls> = {}): FormCheckWithUrls => ({
  id: 'fc-1',
  client_id: 'client-1',
  current_weight: 82.4,
  front_pose_path: 'poses/front.jpg',
  back_pose_path: null,
  notes: null,
  created_at: '2026-08-10T09:00:00.000Z',
  status: 'pending',
  coach_feedback: null,
  reviewed_at: null,
  reviewed_by: null,
  frontPoseSignedUrl: 'https://signed/front.jpg',
  backPoseSignedUrl: null,
  ...overrides,
})

function setup(
  forms: FormCheckWithUrls[] = [],
  submit: Record<string, unknown> = {}
): ReturnType<typeof renderWithProviders> {
  vi.mocked(useFormChecks).mockReturnValue({
    data: forms,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useFormChecks>)
  vi.mocked(useProgressTrend).mockReturnValue({ data: undefined } as unknown as ReturnType<
    typeof useProgressTrend
  >)
  vi.mocked(useSubmitFormCheck).mockReturnValue({
    mutate,
    isPending: false,
    isError: false,
    ...submit,
  } as unknown as ReturnType<typeof useSubmitFormCheck>)
  return renderWithProviders(<FormChecks clientId="client-1" now={new Date()} />, {
    supabaseClient: asSupabaseClient({}),
  })
}

beforeEach(() => {
  mutate.mockReset()
  vi.mocked(abandonFormSubmission).mockReset().mockResolvedValue(undefined)
  vi.mocked(validateImageFile)
    .mockReset()
    .mockResolvedValue({ ok: true, mime: 'image/png', extension: 'png' })
})

async function fillAndSend(weight = '82,5'): Promise<void> {
  await userEvent.upload(screen.getByLabelText('Önden fotoğraf'), photo)
  await userEvent.type(screen.getByLabelText('Bugünkü kilon (kg)'), weight)
  await screen.findByText('Önden, eklendi')
  await userEvent.click(screen.getByRole('button', { name: 'Formu gönder' }))
}

describe('new form check', () => {
  it('names both missing fields at once and sends nothing', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Formu gönder' }))
    expect(screen.getByText('Bugünkü kilonu yaz.')).toBeInTheDocument()
    expect(screen.getByText('Önden bir fotoğraf ekle.')).toBeInTheDocument()
    expect(mutate).not.toHaveBeenCalled()
  })

  it('refuses a weight below 20 kg', async () => {
    setup()
    await fillAndSend('5')
    expect(await screen.findByText('Kilo en az 20 kg olabilir.')).toBeInTheDocument()
    expect(mutate).not.toHaveBeenCalled()
  })

  it('says why a file was refused and does not take it', async () => {
    vi.mocked(validateImageFile).mockResolvedValue({
      ok: false,
      code: 'CONTENT_MISMATCH',
      message: 'Dosyanın içeriği bildirilen türle uyuşmuyor.',
    })
    setup()
    await userEvent.upload(screen.getByLabelText('Önden fotoğraf'), photo)
    expect(
      await screen.findByText('Dosyanın içeriği bildirilen türle uyuşmuyor.')
    ).toBeInTheDocument()
    expect(screen.queryByText('Önden, eklendi')).not.toBeInTheDocument()
  })

  it('sends the weight, the photos and the note', async () => {
    setup()
    await userEvent.type(screen.getByLabelText('Koçuna not (isteğe bağlı)'), 'İyi hafta')
    await userEvent.upload(screen.getByLabelText('Arkadan fotoğraf'), photo)
    await screen.findByText('Arkadan, eklendi')
    await fillAndSend()
    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        clientId: 'client-1',
        currentWeight: 82.5,
        frontFile: photo,
        backFile: photo,
        notes: 'İyi hafta',
      }),
      expect.anything()
    )
  })

  it('retries with the same submission, so a lost answer never makes a second form', async () => {
    setup()
    await fillAndSend()
    await userEvent.click(screen.getByRole('button', { name: 'Formu gönder' }))
    const sent = mutate.mock.calls.map(([input]) => (input as SubmitFormCheckInput).submission?.id)
    expect(sent).toHaveLength(2)
    expect(sent[0]).toBeTruthy()
    expect(sent[1]).toBe(sent[0])
  })

  it('says that nothing is lost when sending failed', () => {
    setup([], { isError: true })
    expect(screen.getByText('Form henüz gitmedi. Yazdıkların duruyor.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Yeniden gönder' })).toBeEnabled()
  })

  it('starts an empty form with its own submission after one was sent', async () => {
    setup()
    await fillAndSend()
    const [input, callbacks] = mutate.mock.calls[0] as [
      SubmitFormCheckInput,
      { onSuccess: () => void },
    ]
    callbacks.onSuccess()
    await waitFor(() => expect(screen.getByLabelText('Bugünkü kilon (kg)')).toHaveValue(''))
    await fillAndSend()
    const second = mutate.mock.calls[1]?.[0] as SubmitFormCheckInput
    expect(second.submission?.id).not.toBe(input.submission?.id)
  })

  it('gives the photos of an unsent form back when the screen closes', () => {
    const { unmount } = setup()
    expect(abandonFormSubmission).not.toHaveBeenCalled()
    unmount()
    expect(abandonFormSubmission).toHaveBeenCalledTimes(1)
  })
})

describe('sent forms', () => {
  it('shows which one waits and what the coach answered', () => {
    setup([
      form(),
      form({
        id: 'fc-2',
        current_weight: 80.1,
        status: 'reviewed',
        coach_feedback: 'Harika gidiyorsun!',
      }),
    ])
    const waiting = screen.getByRole('group', { name: 'Form check kaydı, 82.4 kg' })
    expect(within(waiting).getByText('Koçun henüz yanıtlamadı.')).toBeInTheDocument()
    const answered = screen.getByRole('group', { name: 'Form check kaydı, 80.1 kg' })
    expect(within(answered).getByText('Harika gidiyorsun!')).toBeInTheDocument()
    expect(within(answered).queryByText('Koçun henüz yanıtlamadı.')).not.toBeInTheDocument()
    // Answering is the coach's job.
    expect(screen.queryByRole('link', { name: 'Yanıtla' })).not.toBeInTheDocument()
  })

  it('shows an icon instead of a broken picture', () => {
    setup([form({ front_pose_path: null, frontPoseSignedUrl: null })])
    const row = screen.getByRole('group', { name: 'Form check kaydı, 82.4 kg' })
    expect(within(row).queryByRole('img')).not.toBeInTheDocument()
    expect(row.querySelector('img')).toBeNull()
  })

  it('compares the first form with the latest one, once there are two', () => {
    const { unmount } = setup([form()])
    expect(screen.queryByText('Öncesi ve sonrası')).not.toBeInTheDocument()
    unmount()

    setup([
      form({ id: 'newest', current_weight: 80, created_at: '2026-08-15T09:00:00.000Z' }),
      form({ id: 'oldest', current_weight: 85, created_at: '2026-08-01T09:00:00.000Z' }),
    ])
    expect(screen.getByLabelText('Öncesi')).toHaveValue('oldest')
    expect(screen.getByLabelText('Sonrası')).toHaveValue('newest')
  })
})
