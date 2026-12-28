import { describe, expect, it } from 'vitest'

import type { PlanExerciseRow } from '@repo/api-client/hooks/useWorkoutSession'
import type { WorkoutLog } from '@repo/types'

import {
  averageOf,
  buildNutritionDays,
  buildWeek,
  findTopSet,
  trainingDays,
  weekStart,
} from '@/lib/coach/week'

const plan = (rows: [string, string | null, number | null, string?][]): PlanExerciseRow[] =>
  rows.map(
    ([day, name, sets, raw], index) =>
      ({
        id: `p${index}`,
        day,
        position: index,
        name,
        raw_line: raw ?? name ?? '',
        target_sets: sets,
      }) as PlanExerciseRow
  )

const log = (day: number, name: string, weight: number | null, reps = 8): WorkoutLog =>
  ({
    id: `${day}-${name}-${weight}`,
    exercise_name: name,
    weight_kg: weight,
    reps,
    created_at: new Date(2026, 0, day, 19).toISOString(),
  }) as WorkoutLog

// Tuesday, 13 January 2026
const TODAY = '2026-01-13'

describe('buildWeek', () => {
  it('starts on Monday, also when today is Sunday', () => {
    expect(weekStart(TODAY)).toBe('2026-01-12')
    expect(weekStart('2026-01-18')).toBe('2026-01-12')
    expect(weekStart('2026-01-12')).toBe('2026-01-12')
  })

  it('tells done, partial, today, planned and rest apart', () => {
    const week = buildWeek(
      plan([
        ['Pazartesi', 'Bench Press', 2],
        ['Salı', 'Squat', 3],
        ['Salı', 'Leg Press', 3],
        ['Salı', 'Leg Curl', 3],
        ['Perşembe', 'Row', 3],
        ['Cumartesi', null, null, 'Yürüyüş, 40 dk'],
        ['Pazar', null, null, 'Dinlenme'],
      ]),
      [log(12, 'Bench Press', 40), log(12, 'Bench Press', 42.5), log(13, 'Squat', 75)],
      TODAY
    )
    expect(week.map((day) => day.status)).toEqual([
      'done',
      'partial',
      'rest',
      'planned',
      'rest',
      'planned',
      'rest',
    ])
    expect(week[0]?.topSet).toEqual({ name: 'Bench Press', weightKg: 42.5, reps: 8 })
    expect(week[1]).toMatchObject({
      isToday: true,
      session: 'Squat, Leg Press ve 1 hareket',
      plannedSets: 9,
      doneSets: 1,
    })
    expect(week[5]?.session).toBe('Yürüyüş, 40 dk')
  })

  it('marks a past planned day without sets as missed', () => {
    expect(buildWeek(plan([['Pazartesi', 'Bench Press', 3]]), [], TODAY)[0]?.status).toBe('missed')
  })
})

describe('summaries', () => {
  it('ignores bodyweight sets when looking for the heaviest one', () => {
    expect(findTopSet([log(1, 'Pull Up', null)])).toBeNull()
    expect(findTopSet([log(1, 'Pull Up', null), log(1, 'Row', 45)])?.name).toBe('Row')
  })

  it('counts training days, not sets, in the last seven days', () => {
    const result = trainingDays(
      plan([
        ['Pazartesi', 'Bench Press', 3],
        ['Salı', 'Squat', 3],
        ['Pazar', null, null, 'Dinlenme'],
      ]),
      [log(6, 'Squat', 70), log(7, 'Squat', 70), log(7, 'Squat', 70), log(13, 'Squat', 75)],
      TODAY
    )
    expect(result).toEqual({ done: 2, planned: 2 })
  })

  it('prefers meals, falls back to the daily report and leaves empty days empty', () => {
    const days = buildNutritionDays(
      [
        { log_date: TODAY, kcal: 500, protein_g: 40, carb_g: 50, fat_g: 10 },
        { log_date: TODAY, kcal: null, protein_g: 10, carb_g: null, fat_g: null },
      ] as never,
      [
        { log_date: TODAY, macros: { protein: 1, carb: 1, fat: 1 } },
        { log_date: '2026-01-12', macros: { protein: 100, carb: 100, fat: 10 } },
        { log_date: '2026-01-11', macros: { protein: 0, carb: 0, fat: 0 } },
      ] as never,
      TODAY,
      3
    )
    expect(days.map((day) => day.kcal)).toEqual([null, 890, 500])
    expect(days[2]?.protein).toBe(50)
    expect(averageOf(days, 'kcal')).toBe(695)
    expect(averageOf([], 'kcal')).toBeNull()
  })
})
