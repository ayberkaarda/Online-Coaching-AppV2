// The guided workout: what a set needs before it counts and what is sent at the end.

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useCreateWorkoutLogs, useExercises, useWorkoutLogs } from '@repo/api-client'
import { useWorkoutPlanExercises } from '@repo/api-client/hooks/useWorkoutSession'

import { useLiveWorkout } from '@/components/workout/use-live-workout'

import { renderWithProviders as render, screen, userEvent } from '../test-utils'

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }))
vi.mock('sonner', () => ({ toast }))
vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useCreateWorkoutLogs: vi.fn(),
  useExercises: vi.fn(),
  useWorkoutLogs: vi.fn(),
}))
vi.mock('@repo/api-client/hooks/useWorkoutSession', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client/hooks/useWorkoutSession')>()),
  useWorkoutPlanExercises: vi.fn(),
}))

const save = vi.fn().mockResolvedValue(undefined)
const answer = (hook: unknown, value: unknown): void => {
  vi.mocked(hook as () => unknown).mockReturnValue(value)
}

function Harness() {
  const live = useLiveWorkout({ clientId: 'c-1', currentUserId: 'c-1', today: 'Pazartesi' })
  return live.screen ?? <button onClick={() => live.start()}>Başla</button>
}

beforeEach(() => {
  vi.clearAllMocks()
  answer(useExercises, { data: [{ name: 'bench press', equipment: 'barbell' }] })
  answer(useWorkoutLogs, { data: [] })
  answer(useCreateWorkoutLogs, { mutateAsync: save, isPending: false })
  answer(useWorkoutPlanExercises, {
    data: [
      {
        id: 'row-1',
        day: 'Pazartesi',
        position: 0,
        raw_line: 'Bench Press - 1x6',
        name: 'Bench Press',
        target_sets: 1,
        target_reps: 6,
        target_weight_kg: 57.5,
        video_url: null,
      },
    ],
  })
})

describe('useLiveWorkout', () => {
  it('reads a weight with a comma and stamps a complete workout', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: 'Başla' }))
    expect(screen.getByText('Hareket 1 / 1, halter')).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Kilo (kg)'), '57,5')
    await userEvent.type(screen.getByLabelText('Tekrar'), '6')
    await userEvent.click(screen.getByRole('button', { name: 'Son seti tamamla' }))
    await userEvent.click(screen.getByRole('button', { name: 'Kaydet ve bitir' }))

    expect(save).toHaveBeenCalledWith({
      clientId: 'c-1',
      sets: [
        {
          client_mutation_id: expect.any(String),
          exercise_name: 'Bench Press',
          set_number: 1,
          plan_exercise_id: 'row-1',
          weight_kg: 57.5,
          reps: 6,
          rpe: null,
        },
      ],
      completedAt: expect.any(String),
    })
  })

  it.each([
    ['', '6'],
    ['elli', '6'],
    ['50', ''],
  ])('does not count a set with weight "%s" and reps "%s"', async (weight, reps) => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: 'Başla' }))
    if (weight) await userEvent.type(screen.getByLabelText('Kilo (kg)'), weight)
    if (reps) await userEvent.type(screen.getByLabelText('Tekrar'), reps)
    await userEvent.click(screen.getByRole('button', { name: 'Son seti tamamla' }))

    expect(toast.error).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: 'Son seti tamamla' })).toBeInTheDocument()
  })
})
