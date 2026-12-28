// The client's program: targets, last time's values and the coach's video.

import { describe, expect, it, vi } from 'vitest'

import type { PlanExerciseRow } from '@repo/api-client'
import type { WorkoutLog } from '@repo/types'

import { PlannedExercise } from '@/components/client/training/PlannedExercise'
import GymMode, { type GymModeProps } from '@/components/workout/GymMode'
import { describeSets } from '@/lib/client/describe-sets'

import { renderWithProviders as render, screen } from '../test-utils'

const row = (overrides: Partial<PlanExerciseRow> = {}): PlanExerciseRow =>
  ({
    id: 'row-1',
    day: 'Pazartesi',
    position: 0,
    raw_line: 'Bench Press - 4x6',
    name: 'Bench Press',
    target_sets: 4,
    target_reps: 6,
    target_weight_kg: 57.5,
    target_percent_1rm: null,
    target_rpe: null,
    video_url: null,
    ...overrides,
  }) as PlanExerciseRow

const set = (n: number, weight: number, reps: number): WorkoutLog =>
  ({
    id: `log-${n}`,
    session_id: 's-1',
    plan_exercise_id: 'row-1',
    exercise_name: 'Bench Press',
    set_number: n,
    set_type: 'working',
    weight_kg: weight,
    reps,
    created_at: '2026-12-21T17:00:00.000Z',
    completed_at: '2026-12-21T18:00:00.000Z',
  }) as WorkoutLog

const now = new Date('2026-12-28T09:00:00.000Z')
const exercise = (planRow: PlanExerciseRow, logs: WorkoutLog[] = []): ReturnType<typeof render> =>
  render(
    <ul>
      <PlannedExercise row={planRow} logs={logs} planRowIds={['row-1']} now={now} />
    </ul>
  )

describe('describeSets', () => {
  it('writes the weight again only when it changes', () => {
    expect(
      describeSets([
        { weight_kg: 55, reps: 6 },
        { weight_kg: 55, reps: 5 },
        { weight_kg: 50, reps: 8 },
      ])
    ).toBe('55 kg × 6, 5; 50 kg × 8')
  })

  it('leaves out a missing weight and answers null without sets', () => {
    expect(describeSets([{ weight_kg: null, reps: 12 }])).toBe('12 tekrar')
    expect(describeSets([])).toBeNull()
  })
})

describe('PlannedExercise', () => {
  it('shows the target weight and how it went last time', () => {
    exercise(row(), [set(1, 55, 6), set(2, 55, 5)])

    expect(screen.getByText('4 set, 6 tekrar')).toBeInTheDocument()
    expect(screen.getByText('Hedef 57,5 kg')).toBeInTheDocument()
    expect(screen.getByText(/Geçen sefer/)).toHaveTextContent(
      'Geçen sefer 55 kg × 6, 5 (21 Aralık)'
    )
  })

  it("opens the coach's video in a new tab without handing over the page", () => {
    exercise(row({ video_url: 'https://www.youtube.com/watch?v=abc' }))

    const link = screen.getByRole('link', { name: /Tekniği izle, Bench Press/ })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('shows free text of the coach as it was written', () => {
    exercise(row({ name: null, target_sets: null, target_reps: null, raw_line: 'Dinlenme' }))
    expect(screen.getByRole('listitem')).toHaveTextContent('Dinlenme')
  })
})

describe('GymMode', () => {
  const props: GymModeProps = {
    dayLabel: 'Pazartesi',
    exercises: [
      {
        planExerciseId: 'row-1',
        name: 'Bench Press',
        sets: 4,
        reps: 6,
        videoUrl: null,
        gifSrc: null,
        animatedGifSrc: null,
        equipment: null,
        targetWeightKg: 57.5,
        lastTime: '55 kg × 6, 5',
      },
    ],
    currentIndex: 0,
    currentSet: 1,
    restSeconds: 0,
    restTotalSeconds: 90,
    completedSetCount: 0,
    plannedSetCount: 4,
    weight: '',
    reps: '6',
    isSaving: false,
    onWeightChange: vi.fn(),
    onRepsChange: vi.fn(),
    onCompleteSet: vi.fn(),
    onSkipRest: vi.fn(),
    onFinish: vi.fn(),
  }

  it('keeps the target weight and the last values in view while lifting', () => {
    render(<GymMode {...props} />)
    const main = document.body
    expect(main).toHaveTextContent('57,5 kg')
    expect(main).toHaveTextContent('55 kg × 6, 5')
  })

  it('offers to skip the rest while it runs', () => {
    render(<GymMode {...props} currentSet={2} completedSetCount={1} restSeconds={42} />)
    expect(screen.getByRole('progressbar', { name: 'Dinlenme' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dinlenmeyi atla' })).toBeInTheDocument()
  })
})
