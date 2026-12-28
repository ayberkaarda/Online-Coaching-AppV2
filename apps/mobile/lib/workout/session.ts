// Rules of the set screen, without React and without the queue: which exercise a set belongs
// to, what it was last time, what the next values and the next action are. Tested with node.
//
// An exercise is identified by its plan row (`planExerciseId`), not by its name: the same
// lift can be in a plan twice, on one day or on several, each row with its own target.

import type { SessionExercise } from '@repo/api-client'
import type { WorkoutLogInsert } from '@repo/api-client/api/workout-session'
import type { Tables, WorkoutLog } from '@repo/types'

export type SetType = Tables<'workout_logs'>['set_type']
export type EffortScale = 'rpe' | 'rir'

export interface WorkoutExercise extends SessionExercise {
  /** Plan row id, or `free:<name>` for an exercise the client added. */
  key: string
}

export interface LoggedSet {
  exerciseKey: string
  row: WorkoutLogInsert & { client_mutation_id: string; set_type: SetType; reps: number }
}

export interface SetValues {
  weightKg: number | null
  reps: number
  effort: number | null
  scale: EffortScale
  setType: SetType
}

export interface ActiveWorkout {
  id: string
  clientId: string
  source: 'freestyle' | 'program'
  startedAt: string
  /** Start or last logged set; the honest end of a workout that is finished days later. */
  lastActivityAt: string
  exercises: WorkoutExercise[]
  currentKey: string | null
  sets: LoggedSet[]
  /** Exercises where the client asked for more sets than planned. */
  extraKeys: string[]
  rest: { startedAt: number; endsAt: number } | null
}

const nameKey = (name: string): string => name.trim().toLocaleLowerCase('tr-TR')

export function freeExerciseKey(name: string): string {
  return `free:${nameKey(name)}`
}

export function toWorkoutExercise(exercise: SessionExercise): WorkoutExercise {
  return { ...exercise, key: exercise.planExerciseId ?? freeExerciseKey(exercise.name) }
}

export function setsOf(workout: ActiveWorkout, key: string): LoggedSet[] {
  return workout.sets.filter((set) => set.exerciseKey === key)
}

/** Warm-ups do not count towards the planned sets. */
export function countedSets(sets: readonly LoggedSet[]): number {
  return sets.filter((set) => set.row.set_type !== 'warmup').length
}

/** Planned sets that are done. Warm-ups, extra sets and unplanned exercises do not fill in. */
export function plannedSetsDone(workout: ActiveWorkout): number {
  return workout.exercises.reduce(
    (sum, exercise) => sum + Math.min(exercise.sets, countedSets(setsOf(workout, exercise.key))),
    0
  )
}

/** All planned sets are in. An exercise without a plan is never "done" by itself. */
export function isExerciseDone(workout: ActiveWorkout, exercise: WorkoutExercise): boolean {
  return exercise.sets > 0 && countedSets(setsOf(workout, exercise.key)) >= exercise.sets
}

/** The next unfinished planned exercise after the current one, wrapping to earlier ones. */
export function nextExercise(workout: ActiveWorkout): WorkoutExercise | null {
  const index = workout.exercises.findIndex((item) => item.key === workout.currentKey)
  const ordered = [...workout.exercises.slice(index + 1), ...workout.exercises.slice(0, index)]
  return ordered.find((item) => item.sets > 0 && !isExerciseDone(workout, item)) ?? null
}

/** The database row for one set. `plan_exercise_id` ties it to its prescription. */
export function buildSetRow(
  workout: ActiveWorkout,
  exercise: WorkoutExercise,
  values: SetValues,
  mutationId: string
): LoggedSet['row'] {
  return {
    client_id: workout.clientId,
    session_id: workout.id,
    exercise_name: exercise.name,
    plan_exercise_id: exercise.planExerciseId,
    weight_kg: values.weightKg,
    reps: values.reps,
    rpe: values.scale === 'rpe' ? values.effort : null,
    rir: values.scale === 'rir' ? values.effort : null,
    set_type: values.setType,
    set_number: setsOf(workout, exercise.key).length + 1,
    client_mutation_id: mutationId,
    // When the set was done. Offline it can reach the server hours later.
    created_at: new Date().toISOString(),
  }
}

/**
 * The working sets of the last workout with this exercise, in order.
 *
 * Sets logged against the same plan row win. Without any, sets with the same name count, but
 * never those of another row of today's plan: a light day must not show up on the heavy day.
 */
export function previousSets(
  logs: readonly WorkoutLog[] | null | undefined,
  exercise: WorkoutExercise,
  planExerciseIds: readonly string[],
  currentWorkoutId?: string
): WorkoutLog[] {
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
            nameKey(log.exercise_name) === nameKey(exercise.name) &&
            (log.plan_exercise_id === null || !planExerciseIds.includes(log.plan_exercise_id))
        )

  const groupOf = (log: WorkoutLog): string =>
    log.session_id ?? log.completed_at ?? new Date(log.created_at).toDateString()
  const newest = candidates.reduce<WorkoutLog | null>(
    (latest, log) =>
      latest === null || Date.parse(log.created_at) > Date.parse(latest.created_at) ? log : latest,
    null
  )
  if (!newest) return []
  return candidates
    .filter((log) => groupOf(log) === groupOf(newest))
    .sort(
      (a, b) =>
        (a.set_number ?? 0) - (b.set_number ?? 0) ||
        Date.parse(a.created_at) - Date.parse(b.created_at)
    )
}

/** Starting values of the next set. Effort is always empty: it is felt, not predicted. */
export function nextValues(
  exercise: WorkoutExercise,
  logged: readonly LoggedSet[],
  previous: readonly WorkoutLog[],
  scale: EffortScale
): SetValues {
  const last = logged.at(-1)
  const before = previous[countedSets(logged)] ?? previous.at(-1)
  return {
    weightKg: last
      ? (last.row.weight_kg ?? null)
      : (exercise.weightKg ?? before?.weight_kg ?? null),
    reps: last?.row.reps ?? (exercise.reps > 0 ? exercise.reps : (before?.reps ?? 8)),
    effort: null,
    scale,
    setType: 'working',
  }
}

/** Same limits as the web log form (`workoutLogSchema`); effort is a whole number. */
export const LIMITS = {
  weight: { min: 0, max: 1000, step: 2.5 },
  reps: { min: 1, max: 999, step: 1 },
  rpe: { min: 1, max: 10, step: 1, start: 8 },
  rir: { min: 0, max: 10, step: 1, start: 2 },
} as const

export function stepWeight(value: number | null, direction: 1 | -1): number | null {
  const { min, max, step } = LIMITS.weight
  if (value === null) return direction === 1 ? step : null
  if (value === 0 && direction === -1) return null
  // 56 + goes to 57.5, not to 58.5: land on plate steps.
  const next =
    direction === 1 ? (Math.floor(value / step) + 1) * step : (Math.ceil(value / step) - 1) * step
  return Math.min(max, Math.max(min, next))
}

export function stepReps(value: number, direction: 1 | -1): number {
  return Math.min(LIMITS.reps.max, Math.max(LIMITS.reps.min, value + direction))
}

export function stepEffort(
  value: number | null,
  direction: 1 | -1,
  scale: EffortScale
): number | null {
  const { min, max, start } = LIMITS[scale]
  if (value === null) return start
  const next = value + direction
  if (next < min) return null
  return Math.min(max, next)
}
