// "Bugün": what is due, what is finished and what could not be loaded.

import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  useFormChecks,
  useNotifications,
  useNutritionLogs,
  useNutritionTargets,
  useProfile,
  useProgressTrend,
  useUnreadMessages,
  useWorkoutLogs,
  useWorkoutPlanExercises,
  useWorkoutSessions,
} from '@repo/api-client'
import { dayNameOf } from '@repo/domain'

import { TodayScreen } from '@/components/client/today/TodayScreen'

import { renderWithProviders as render, screen, userEvent, within } from '../test-utils'

vi.mock('next/navigation', async () => (await import('./navigation-stub')).navigationStub)
vi.mock('next/link', async () => ({ default: (await import('./navigation-stub')).LinkStub }))
vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useFormChecks: vi.fn(),
  useNotifications: vi.fn(),
  useNutritionLogs: vi.fn(),
  useNutritionTargets: vi.fn(),
  useProfile: vi.fn(),
  useProgressTrend: vi.fn(),
  useUnreadMessages: vi.fn(),
  useWorkoutLogs: vi.fn(),
  useWorkoutPlanExercises: vi.fn(),
  useWorkoutSessions: vi.fn(),
}))

const now = new Date()
const refetch = vi.fn()

function answer(hook: unknown, data: unknown, overrides: Record<string, unknown> = {}): void {
  vi.mocked(hook as () => unknown).mockReturnValue({
    data,
    isLoading: false,
    isSuccess: true,
    isError: false,
    refetch,
    ...overrides,
  })
}

const row = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 'row-1',
  day: dayNameOf(now),
  position: 0,
  raw_line: 'Bench Press - 4x6',
  name: 'Bench Press',
  target_sets: 4,
  target_reps: 6,
  target_weight_kg: 57.5,
  video_url: null,
  ...overrides,
})

const log = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 'log-1',
  session_id: null,
  set_type: 'working',
  completed_at: now.toISOString(),
  created_at: now.toISOString(),
  ...overrides,
})

beforeEach(() => {
  vi.clearAllMocks()
  answer(useProfile, { current_streak: 0 })
  answer(useWorkoutPlanExercises, [row()])
  answer(useWorkoutLogs, [])
  answer(useWorkoutSessions, [])
  answer(useNutritionTargets, null)
  answer(useNutritionLogs, [])
  answer(useUnreadMessages, { count: 0, latest: null })
  answer(useFormChecks, [{ created_at: now.toISOString(), status: 'pending' }])
  answer(useProgressTrend, { points: [] })
  answer(useNotifications, [])
})

const tasks = (): HTMLElement => screen.getByRole('list', { name: 'Bugünün işleri' })

describe('TodayScreen', () => {
  it("offers today's workout with its target weight", async () => {
    const handleStart = vi.fn()
    render(<TodayScreen userId="client-1" onStartWorkout={handleStart} />)

    const block = screen.getByRole('region', { name: 'Bugünkü antrenman' })
    expect(within(block).getByText('4 set, 6 tekrar, 57,5 kg')).toBeInTheDocument()

    await userEvent.click(within(block).getByRole('button', { name: 'Antrenmana başla' }))
    expect(handleStart).toHaveBeenCalledOnce()
  })

  it('moves a workout finished today to the end and does not offer it again', () => {
    answer(useWorkoutLogs, [log(), log({ id: 'log-2' }), log({ id: 'log-3', set_type: 'warmup' })])
    render(<TodayScreen userId="client-1" onStartWorkout={vi.fn()} />)

    expect(screen.queryByRole('button', { name: 'Antrenmana başla' })).not.toBeInTheDocument()
    expect(within(tasks()).getAllByRole('listitem').at(-1)).toHaveTextContent(
      'Bitti: Antrenman bitti, 2 set'
    )
  })

  it('keeps offering a workout whose sets were never finished', () => {
    answer(useWorkoutLogs, [log({ completed_at: null })])
    render(<TodayScreen userId="client-1" onStartWorkout={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Antrenmana başla' })).toBeInTheDocument()
  })

  it('says so when there is no plan at all, and when only today is free', () => {
    answer(useWorkoutPlanExercises, [])
    const { rerender } = render(<TodayScreen userId="client-1" onStartWorkout={vi.fn()} />)
    expect(screen.getByText('Aktif planın yok')).toBeInTheDocument()

    answer(useWorkoutPlanExercises, [row({ day: dayNameOf(new Date(+now + 86_400_000)) })])
    rerender(<TodayScreen userId="client-1" onStartWorkout={vi.fn()} />)
    expect(screen.getByText('Bugün antrenman yok')).toBeInTheDocument()
  })

  it('reports a failed part and asks only for that one again', async () => {
    answer(useNutritionLogs, undefined, { isError: true, isSuccess: false })
    render(<TodayScreen userId="client-1" onStartWorkout={vi.fn()} />)

    expect(screen.getByRole('alert')).toHaveTextContent('Bazı bilgiler yüklenemedi.')
    await userEvent.click(screen.getByRole('button', { name: 'Yeniden dene' }))
    expect(refetch).toHaveBeenCalledOnce()
  })
})
