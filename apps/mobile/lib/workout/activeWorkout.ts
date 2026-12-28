// The workout that is running now. It lives outside the screen, so leaving the set screen and
// coming back continues where the client was, and "Bugün" can offer the way back.
//
// Every write goes to the offline outbox (`lib/sync`), online or not. That contract is
// unchanged: create_session first, then the sets, then complete_session; FIFO keeps the
// foreign keys valid. `delete_set` always follows its `create_set`, so undo is safe offline.

import type { SessionExercise } from '@repo/api-client'
import type {
  CompleteWorkoutSessionInput,
  DeleteWorkoutSetInput,
  WorkoutSessionInsert,
} from '@repo/api-client/api/workout-session'
import { useSyncExternalStore } from 'react'

import { daysBetween } from '../format'
import { enqueue } from '../sync/queue'
import { refreshPendingCount, requestFlush } from '../sync/syncStore'
import {
  buildSetRow,
  freeExerciseKey,
  toWorkoutExercise,
  type ActiveWorkout,
  type SetValues,
} from './session'
import { loadActiveWorkout, saveActiveWorkout } from './storage'

export const REST_SECONDS = 90
const REST_EXTENSION_SECONDS = 30

export interface FinishedWorkout {
  clientId: string
  endedAt: string
  setCount: number
}

interface State {
  active: ActiveWorkout | null
  /** The last workout finished on this device; it may still be waiting in the outbox. */
  finished: FinishedWorkout | null
}

let state: State = { active: null, finished: null }
const listeners = new Set<() => void>()

function commit(next: Partial<State>): void {
  const before = state.active
  state = { ...state, ...next }
  if (state.active !== before) saveActiveWorkout(state.active)
  for (const listener of listeners) listener()
}

function update(change: (workout: ActiveWorkout) => ActiveWorkout): void {
  if (state.active) commit({ active: change(state.active) })
}

function send(
  workout: Pick<ActiveWorkout, 'id' | 'clientId'>,
  op: Parameters<typeof enqueue>[0],
  payload: object,
  mutationId?: string
): void {
  enqueue(op, payload, { clientId: workout.clientId, sessionId: workout.id }, mutationId)
  refreshPendingCount()
  requestFlush()
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Called once when the app starts, after the queue tables exist. */
export function restoreActiveWorkout(): void {
  const saved = state.active ? null : loadActiveWorkout()
  if (saved) commit({ active: { ...saved, rest: null } })
}

export const getActiveWorkout = (): ActiveWorkout | null => state.active

/** Only the signed-in client's workout: a second account on the phone never sees it. */
export function useActiveWorkout(clientId: string | undefined): ActiveWorkout | null {
  const { active } = useSyncExternalStore(
    subscribe,
    () => state,
    () => state
  )
  return active && active.clientId === clientId ? active : null
}

export function useFinishedWorkout(clientId: string | undefined): FinishedWorkout | null {
  const { finished } = useSyncExternalStore(
    subscribe,
    () => state,
    () => state
  )
  return finished && finished.clientId === clientId ? finished : null
}

export function startWorkout(clientId: string, planned: readonly SessionExercise[]): void {
  const id = crypto.randomUUID()
  const startedAt = new Date().toISOString()
  const exercises = planned.map(toWorkoutExercise)
  const source = exercises.length > 0 ? 'program' : 'freestyle'
  commit({
    active: {
      id,
      clientId,
      source,
      startedAt,
      lastActivityAt: startedAt,
      exercises,
      currentKey: exercises[0]?.key ?? null,
      sets: [],
      extraKeys: [],
      rest: null,
    },
  })
  const row: WorkoutSessionInsert = { id, client_id: clientId, source, started_at: startedAt }
  send({ id, clientId }, 'create_session', row)
}

export function selectExercise(key: string): void {
  update((workout) => ({ ...workout, currentKey: key }))
}

/** Adds an exercise that is not in the plan, or returns to it when it is already there. */
export function addFreeExercise(name: string): void {
  const trimmed = name.trim()
  if (trimmed.length === 0) return
  const key = freeExerciseKey(trimmed)
  update((workout) => ({
    ...workout,
    currentKey: key,
    exercises: workout.exercises.some((item) => item.key === key)
      ? workout.exercises
      : [
          ...workout.exercises,
          {
            key,
            planExerciseId: null,
            name: trimmed,
            sets: 0,
            reps: 0,
            weightKg: null,
            videoUrl: null,
          },
        ],
  }))
}

export function askForExtraSet(): void {
  update((workout) =>
    workout.currentKey
      ? { ...workout, extraKeys: [...workout.extraKeys, workout.currentKey] }
      : workout
  )
}

export function logSet(values: SetValues): void {
  const workout = state.active
  const exercise = workout?.exercises.find((item) => item.key === workout.currentKey)
  if (!workout || !exercise) return
  const row = buildSetRow(workout, exercise, values, crypto.randomUUID())
  const now = Date.now()
  update((current) => ({
    ...current,
    sets: [...current.sets, { exerciseKey: exercise.key, row }],
    extraKeys: current.extraKeys.filter((key) => key !== exercise.key),
    lastActivityAt: new Date(now).toISOString(),
    rest: { startedAt: now, endsAt: now + REST_SECONDS * 1000 },
  }))
  send(workout, 'create_set', row, row.client_mutation_id)
}

/** Takes back the last set, wherever it was logged, and returns to its exercise. */
export function undoLastSet(): void {
  const active = state.active
  const last = active?.sets.at(-1)
  if (!active || !last) return
  update((workout) => ({
    ...workout,
    currentKey: last.exerciseKey,
    sets: workout.sets.slice(0, -1),
    rest: null,
  }))
  const input: DeleteWorkoutSetInput = {
    client_id: last.row.client_id,
    client_mutation_id: last.row.client_mutation_id,
  }
  send(active, 'delete_set', input, last.row.client_mutation_id)
}

export function skipRest(): void {
  update((workout) => ({ ...workout, rest: null }))
}

export function extendRest(): void {
  update((workout) =>
    workout.rest
      ? {
          ...workout,
          rest: {
            ...workout.rest,
            endsAt: Math.max(workout.rest.endsAt, Date.now()) + REST_EXTENSION_SECONDS * 1000,
          },
        }
      : workout
  )
}

/** Ends the workout. `ended_at` is what makes its sets count as evidence for progression. */
export function finishWorkout(difficulty: number | null): void {
  const workout = state.active
  if (!workout) return
  const now = new Date()
  const endedAt =
    daysBetween(new Date(workout.startedAt), now) > 0 ? workout.lastActivityAt : now.toISOString()
  const input: CompleteWorkoutSessionInput = {
    id: workout.id,
    ended_at: endedAt,
    perceived_difficulty: difficulty,
  }
  commit({
    active: null,
    finished: { clientId: workout.clientId, endedAt, setCount: workout.sets.length },
  })
  send(workout, 'complete_session', input)
}
