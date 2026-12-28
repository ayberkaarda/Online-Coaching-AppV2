// Helpers around the seven-day workout plan text that both roles edit.

import type { SessionExercise } from '@repo/api-client/hooks/useWorkoutSession'
import { DAY_NAMES, parseWorkoutPlan, type DayName, type Json, type WorkoutPlan } from '@repo/types'

export function emptyWorkoutPlan(): WorkoutPlan {
  const plan = {} as WorkoutPlan
  for (const day of DAY_NAMES) plan[day] = ''
  return plan
}

/** A copy of the plan with one day replaced. */
export function withDay(plan: WorkoutPlan, day: DayName, value: string): WorkoutPlan {
  const next: WorkoutPlan = { ...plan }
  next[day] = value
  return next
}

/** `program_approvals.workout_data` is stored as Json; reads it safely into a plan. */
export function jsonToWorkoutPlan(value: Json): WorkoutPlan {
  return parseWorkoutPlan(typeof value === 'string' ? value : JSON.stringify(value))
}

/**
 * Turns lines like "1. Bench Press - 4x8 | not" into exercises; other lines are skipped.
 *
 * Fallback only: the real source is `workout_plan_exercises`, parsed in SQL. This covers a
 * plan that is still a draft on screen and therefore has no rows, and no ids, yet.
 */
export function parseDayPlan(plan: string): SessionExercise[] {
  const result: SessionExercise[] = []

  for (const line of plan.split('\n')) {
    if (!/^\d+\./.test(line) && !line.includes('-')) continue

    const parts = line.split('-')
    if (parts.length < 2) continue

    const rawName = parts[0]
    const rawSetsReps = parts[1]
    if (rawName === undefined || rawSetsReps === undefined) continue

    const name = rawName.replace(/^\d+\.\s*/, '').trim()
    if (!name) continue

    const setsReps = (rawSetsReps.split('|')[0] ?? '').trim().split(/[xX]/)
    const sets = Number.parseInt(setsReps[0] ?? '', 10) || 3
    const reps = Number.parseInt(setsReps[1] ?? '', 10) || 12

    result.push({ planExerciseId: null, name, sets, reps, weightKg: null, videoUrl: null })
  }

  return result
}
