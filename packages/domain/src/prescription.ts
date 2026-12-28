// What the coach planned for an exercise and what the client did with it last time. Both apps
// show these next to each other, so the rules are shared.

import { formatNumber } from './calendar'
import { rpeToPercent } from './intensity'

export interface PlannedTarget {
  target_reps: number | null
  target_weight_kg: number | null
  target_percent_1rm: number | null
  target_rpe: number | null
}

/** "57,5 kg", "maksimumun %75’i" or "RPE 8, yaklaşık %70"; `null` when nothing is set. */
export function targetText(row: PlannedTarget): string | null {
  const parts: string[] = []
  if (row.target_weight_kg !== null) parts.push(`${formatNumber(row.target_weight_kg)} kg`)
  if (row.target_percent_1rm !== null) {
    parts.push(`maksimumun %${formatNumber(row.target_percent_1rm, 0)}’i`)
  }
  if (row.target_rpe !== null) {
    // `rpeToPercent` accepts 1-10 only.
    const percent =
      row.target_percent_1rm === null &&
      row.target_reps !== null &&
      row.target_rpe >= 1 &&
      row.target_rpe <= 10
        ? `, yaklaşık %${formatNumber(rpeToPercent(row.target_rpe, row.target_reps), 0)}`
        : ''
    parts.push(`RPE ${formatNumber(row.target_rpe, 1)}${percent}`)
  }
  return parts.length > 0 ? parts.join(', ') : null
}

export interface HistorySet {
  exercise_name: string
  plan_exercise_id: string | null
  session_id: string | null
  completed_at: string | null
  created_at: string
  set_number: number | null
  set_type: string
  reps: number | null
}

export interface HistoryExercise {
  planExerciseId: string | null
  name: string
}

export const exerciseNameKey = (name: string): string => name.trim().toLocaleLowerCase('tr-TR')

/**
 * The working sets of the last workout with this exercise, in order.
 *
 * Sets logged against the same plan row win. Without any, sets with the same name count, but
 * never those of another row of today's plan: a light day must not show up on the heavy day.
 */
export function previousSets<T extends HistorySet>(
  logs: readonly T[] | null | undefined,
  exercise: HistoryExercise,
  planExerciseIds: readonly string[],
  currentWorkoutId?: string
): T[] {
  const usable = (logs ?? []).filter(
    (log) =>
      log.set_type !== 'warmup' &&
      log.reps !== null &&
      (currentWorkoutId === undefined || log.session_id !== currentWorkoutId)
  )
  const sameRow = usable.filter(
    (log) => exercise.planExerciseId !== null && log.plan_exercise_id === exercise.planExerciseId
  )
  const candidates =
    sameRow.length > 0
      ? sameRow
      : usable.filter(
          (log) =>
            exerciseNameKey(log.exercise_name) === exerciseNameKey(exercise.name) &&
            (log.plan_exercise_id === null || !planExerciseIds.includes(log.plan_exercise_id))
        )

  const groupOf = (log: T): string =>
    log.session_id ?? log.completed_at ?? new Date(log.created_at).toDateString()
  const newest = candidates.reduce<T | null>(
    (latest, log) =>
      latest === null || Date.parse(log.created_at) > Date.parse(latest.created_at) ? log : latest,
    null
  )
  if (!newest) return []
  const order = (log: T): number => log.set_number ?? 0
  return candidates
    .filter((log) => groupOf(log) === groupOf(newest))
    .sort((a, b) => order(a) - order(b) || Date.parse(a.created_at) - Date.parse(b.created_at))
}
