import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ExerciseSuggestion } from '@repo/api-client'
import {
  UserFacingError,
  useActiveWorkoutPlanId,
  useDecideProgression,
  useDeleteMesocycle,
  useMesocycles,
  useProgressionSuggestions,
  useSaveExerciseVideo,
  useSaveMesocycle,
  useWorkoutPlanExercises,
} from '@repo/api-client'
import { wrapSupabaseError } from '@repo/api-client/query/supabase-error'

import { ExerciseVideos } from '@/components/training/ExerciseVideos'
import { MesocycleEditor } from '@/components/training/MesocycleEditor'
import { ProgressionSuggestions } from '@/components/training/ProgressionSuggestions'

import { toast } from 'sonner'

import { renderWithProviders, screen, userEvent, waitFor, within } from '../test-utils'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useActiveWorkoutPlanId: vi.fn(),
  useDecideProgression: vi.fn(),
  useDeleteMesocycle: vi.fn(),
  useMesocycles: vi.fn(),
  useProgressionSuggestions: vi.fn(),
  useSaveExerciseVideo: vi.fn(),
  useSaveMesocycle: vi.fn(),
  useWorkoutPlanExercises: vi.fn(),
}))

type AnyHook = (...args: never[]) => unknown
const stub = (hook: AnyHook, value: unknown): void => {
  vi.mocked(hook).mockReturnValue(value)
}
const loaded = (data: unknown): unknown => ({
  data,
  isLoading: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
})
const mutation = (patch: object = {}) => ({
  mutate: vi.fn(),
  reset: vi.fn(),
  isPending: false,
  isError: false,
  error: null,
  ...patch,
})

afterEach(() => {
  vi.clearAllMocks()
})

const SQUAT: ExerciseSuggestion = {
  exerciseName: 'Squat',
  planExerciseIds: ['row-1'],
  days: ['Pazartesi'],
  targetSets: 4,
  targetReps: 8,
  fromWeightKg: 60,
  toWeightKg: 62.5,
  reason: 'target-met-twice',
  evidenceAt: '2026-12-20T10:00:00Z',
} as ExerciseSuggestion
const LIGHT_SQUAT: ExerciseSuggestion = {
  ...SQUAT,
  planExerciseIds: ['row-2'],
  days: ['Perşembe'],
  fromWeightKg: 45,
  toWeightKg: 42.5,
  reason: 'target-missed-twice',
}

describe('weight suggestions', () => {
  /** What is on screen, and what the records say when they are read again. */
  const suggest = (
    suggestions: ExerciseSuggestion[],
    refresh: () => Promise<ExerciseSuggestion[]> = async () => structuredClone(suggestions)
  ): void =>
    stub(useProgressionSuggestions, { suggestions, isLoading: false, error: null, refresh })

  it('shows what each suggestion is based on, a heavy and a light day apart', () => {
    suggest([SQUAT, LIGHT_SQUAT])
    stub(useDecideProgression, mutation())
    renderWithProviders(<ProgressionSuggestions clientId="c1" />)

    const [heavy, light] = screen.getAllByRole('listitem')
    expect(heavy).toHaveTextContent('Pazartesi, 4 × 8')
    expect(heavy).toHaveTextContent('Son iki antrenmanda 60 kg ile bütün setleri tamamladı.')
    expect(light).toHaveTextContent('Perşembe, 4 × 8')
    expect(light).toHaveTextContent('Son iki antrenmanda 45 kg ile hedef tekrarlara ulaşamadı.')
  })

  it('changes nothing by itself and accepts with the weight the coach typed', async () => {
    const decide = mutation()
    suggest([SQUAT])
    stub(useDecideProgression, decide)
    renderWithProviders(<ProgressionSuggestions clientId="c1" />)
    expect(decide.mutate).not.toHaveBeenCalled()

    const weight = screen.getByLabelText(/Yeni ağırlık \(kg\)/)
    expect(weight).toHaveValue('62,5')
    await userEvent.clear(weight)
    const accept = screen.getByRole('button', { name: 'Squat önerisini kabul et' })
    expect(accept).toBeDisabled()

    await userEvent.type(weight, '61,25')
    await userEvent.click(accept)
    await waitFor(() =>
      expect(decide.mutate).toHaveBeenCalledWith({
        suggestion: SQUAT,
        decision: 'accepted',
        toWeightKg: 61.25,
      })
    )
  })

  it.each([
    ['a newer workout', async () => [{ ...SQUAT, evidenceAt: '2026-12-27T10:00:00Z' }]],
    ['another weight', async () => [{ ...SQUAT, toWeightKg: 65 }]],
    ['no suggestion any more', async () => []],
  ])('decides nothing when the records now give %s', async (_case, refresh) => {
    const decide = mutation()
    suggest([SQUAT], refresh)
    stub(useDecideProgression, decide)
    renderWithProviders(<ProgressionSuggestions clientId="c1" />)

    await userEvent.click(screen.getByRole('button', { name: 'Squat önerisini kabul et' }))
    await waitFor(() =>
      expect(toast.info).toHaveBeenCalledWith(expect.stringContaining('öneri bu arada değişti'))
    )
    expect(decide.mutate).not.toHaveBeenCalled()
  })

  it('decides nothing when the records cannot be read again', async () => {
    const decide = mutation()
    suggest([SQUAT], () => Promise.reject(new Error('offline')))
    stub(useDecideProgression, decide)
    renderWithProviders(<ProgressionSuggestions clientId="c1" />)

    await userEvent.click(screen.getByRole('button', { name: 'Squat önerisini şimdilik geç' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(decide.mutate).not.toHaveBeenCalled()
  })

  it('dismisses the whole suggestion', async () => {
    const decide = mutation()
    suggest([SQUAT])
    stub(useDecideProgression, decide)
    renderWithProviders(<ProgressionSuggestions clientId="c1" />)
    await userEvent.click(screen.getByRole('button', { name: 'Squat önerisini şimdilik geç' }))
    await waitFor(() =>
      expect(decide.mutate).toHaveBeenCalledWith({ suggestion: SQUAT, decision: 'dismissed' })
    )
  })

  it('keeps the card and offers a refresh when the plan changed meanwhile', async () => {
    const decide = mutation({
      isError: true,
      error: wrapSupabaseError({ code: 'P0002', message: 'Plan bu arada değişti.' }),
    })
    suggest([SQUAT])
    stub(useDecideProgression, decide)
    renderWithProviders(<ProgressionSuggestions clientId="c1" />)

    expect(screen.getByRole('alert')).toHaveTextContent('Kayıt bu arada değişti.')
    expect(screen.getByLabelText(/Yeni ağırlık/)).toHaveValue('62,5')
    await userEvent.click(screen.getByRole('button', { name: 'Öneriyi yenile' }))
    await waitFor(() => expect(decide.reset).toHaveBeenCalled())
  })
})

describe('training blocks', () => {
  const BLOCK = {
    id: 'b1',
    plan_id: 'p1',
    position: 2,
    name: 'Hacim',
    weeks: 5,
    deload_week: 5,
    goal: 'bulk',
  }

  beforeEach(() => {
    stub(useDeleteMesocycle, mutation())
    stub(useSaveMesocycle, mutation())
    stub(useActiveWorkoutPlanId, loaded('p1'))
    stub(useMesocycles, loaded([BLOCK]))
  })

  it('adds a block after the last one', async () => {
    const save = mutation()
    stub(useSaveMesocycle, save)
    renderWithProviders(<MesocycleEditor clientId="c1" />)
    await userEvent.click(screen.getByRole('button', { name: 'Blok ekle' }))
    await userEvent.type(screen.getByLabelText('Blok adı'), ' Güç ')
    await userEvent.click(screen.getByRole('button', { name: 'Bloğu kaydet' }))

    expect(save.mutate.mock.calls[0]?.[0]).toEqual({
      plan_id: 'p1',
      position: 3,
      name: 'Güç',
      weeks: 4,
      deload_week: null,
      goal: 'bulk',
    })
  })

  it('rejects a light week outside the block without saving', async () => {
    const save = mutation()
    stub(useSaveMesocycle, save)
    renderWithProviders(<MesocycleEditor clientId="c1" />)
    await userEvent.click(screen.getByRole('button', { name: 'Hacim bloğunu düzenle' }))
    const weeks = screen.getByLabelText('Süre (hafta)')
    await userEvent.clear(weeks)
    await userEvent.type(weeks, '3')
    await userEvent.click(screen.getByRole('button', { name: 'Bloğu kaydet' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Hafif hafta bloğun içinde olmalı.')
    expect(save.mutate).not.toHaveBeenCalled()
  })

  it('deletes only after a confirmation', async () => {
    const remove = mutation()
    stub(useDeleteMesocycle, remove)
    renderWithProviders(<MesocycleEditor clientId="c1" />)
    await userEvent.click(screen.getByRole('button', { name: 'Hacim bloğunu sil' }))
    expect(remove.mutate).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Evet, sil' }))
    expect(remove.mutate.mock.calls[0]?.[0]).toBe('b1')
  })

  it('asks for a saved plan first', () => {
    stub(useMesocycles, loaded([]))
    stub(useActiveWorkoutPlanId, loaded(null))
    renderWithProviders(<MesocycleEditor clientId="c1" />)
    expect(screen.getByText(/Önce programı kaydet\./)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Blok ekle' })).not.toBeInTheDocument()
  })
})

describe('technique videos', () => {
  beforeEach(() => {
    stub(
      useWorkoutPlanExercises,
      loaded([
        { id: 'row-1', day: 'Pazartesi', position: 0, name: 'Squat', video_url: null },
        {
          id: 'row-2',
          day: 'Pazartesi',
          position: 1,
          name: 'Bench Press',
          video_url: 'https://example.com/bench',
        },
      ])
    )
  })

  it('saves the link for one exercise', async () => {
    const save = mutation()
    stub(useSaveExerciseVideo, save)
    renderWithProviders(<ExerciseVideos clientId="c1" />)
    await userEvent.click(screen.getByRole('button', { name: 'Squat için video ekle' }))
    await userEvent.type(
      screen.getByLabelText('Squat video bağlantısı'),
      'https://example.com/squat{Enter}'
    )
    expect(save.mutate.mock.calls[0]?.[0]).toEqual({
      planExerciseId: 'row-1',
      url: 'https://example.com/squat',
    })
  })

  it('keeps the typed link when it is refused', async () => {
    stub(
      useSaveExerciseVideo,
      mutation({ isError: true, error: new UserFacingError('Bağlantı https:// ile başlamalı.') })
    )
    renderWithProviders(<ExerciseVideos clientId="c1" />)
    await userEvent.click(screen.getByRole('button', { name: 'Squat için video ekle' }))
    await userEvent.type(screen.getByLabelText('Squat video bağlantısı'), 'http://x.com{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent('Bağlantı https:// ile başlamalı.')
    expect(screen.getByLabelText('Squat video bağlantısı')).toHaveValue('http://x.com')
  })

  it('opens an existing video in a new tab without handing over the page', () => {
    stub(useSaveExerciseVideo, mutation())
    renderWithProviders(<ExerciseVideos clientId="c1" />)
    const row = screen.getByText('Bench Press').closest('li') as HTMLElement
    const link = within(row).getByRole('link')
    expect(link).toHaveAttribute('href', 'https://example.com/bench')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })
})
