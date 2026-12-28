// The workout that is running now. It lives outside the screen, so leaving the set screen and
// coming back continues where the client was, and "Bugün" can offer the way back.
//
// Every write goes to the offline outbox (`lib/sync`), online or not. That contract is
// unchanged: create_session first, then the sets, then complete_session; FIFO keeps the
// foreign keys valid. `delete_set` always follows its `create_set`, so undo is safe offline.
//
// The workout on the phone and its outbox item are written in one transaction, and the screen
// changes only after it: what the client sees is stored and will be sent, or neither happened.

import type { SessionExercise } from '@repo/api-client'
import type {
  CompleteWorkoutSessionInput,
  DeleteWorkoutSetInput,
  WorkoutSessionInsert,
} from '@repo/api-client/api/workout-session'
import { useSyncExternalStore } from 'react'

import { daysBetween } from '../format'
import { getSyncDb } from '../sync/db'
import { enqueue, type SyncOp } from '../sync/queue'
import { refreshPendingCount, requestFlush } from '../sync/syncStore'
import { toastNotifier } from '../toast'
import {
  buildSetRow,
  countedSets,
  freeExerciseKey,
  toWorkoutExercise,
  type ActiveWorkout,
  type SetValues,
} from './session'
import { loadActiveWorkout, saveActiveWorkout } from './storage'

export const REST_SECONDS = 90
const REST_EXTENSION_SECONDS = 30

export interface FinishedWorkout {
  endedAt: string
  /** Working sets, like everywhere else the count is shown. */
  setCount: number
}

interface State {
  /** The signed-in account; the workouts of other accounts stay in storage. */
  clientId: string | null
  active: ActiveWorkout | null
  /** The last workout per client finished on this device; it may still wait in the outbox. */
  finished: Record<string, FinishedWorkout>
}

interface OutboxItem {
  op: SyncOp
  payload: object
  mutationId?: string
}

let state: State = { clientId: null, active: null, finished: {} }
const listeners = new Set<() => void>()

function publish(next: Partial<State>): void {
  state = { ...state, ...next }
  for (const listener of listeners) listener()
}

/** Stores the workout and its outbox item together. False when the phone could not store them. */
function commit(
  workout: Pick<ActiveWorkout, 'id' | 'clientId'>,
  active: ActiveWorkout | null,
  item?: OutboxItem,
  finished?: FinishedWorkout
): boolean {
  const { clientId } = workout
  try {
    getSyncDb().withTransactionSync(() => {
      saveActiveWorkout(clientId, active)
      if (item) {
        enqueue(item.op, item.payload, { clientId, sessionId: workout.id }, item.mutationId)
      }
    })
  } catch {
    toastNotifier.error('Telefona kaydedilemedi. Boş yer olduğundan emin ol, sonra yeniden dene.')
    return false
  }
  publish({
    active,
    finished: finished ? { ...state.finished, [clientId]: finished } : state.finished,
  })
  if (item) {
    refreshPendingCount()
    requestFlush()
  }
  return true
}

function update(change: (workout: ActiveWorkout) => ActiveWorkout, item?: OutboxItem): boolean {
  return state.active !== null && commit(state.active, change(state.active), item)
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Switches to the workout of the account that signed in, or to none after sign-out. */
export function openWorkouts(clientId: string | null): void {
  if (clientId === state.clientId) return
  const saved = clientId === null ? null : loadActiveWorkout(clientId)
  publish({ clientId, active: saved ? { ...saved, rest: null } : null })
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
  return (clientId !== undefined && finished[clientId]) || null
}

/** Starts a workout. A running one is kept: it has to be finished, not replaced. */
export function startWorkout(clientId: string, planned: readonly SessionExercise[]): void {
  openWorkouts(clientId)
  if (state.active) return
  const id = crypto.randomUUID()
  const startedAt = new Date().toISOString()
  const exercises = planned.map(toWorkoutExercise)
  const source = exercises.length > 0 ? 'program' : 'freestyle'
  const row: WorkoutSessionInsert = { id, client_id: clientId, source, started_at: startedAt }
  commit(
    { id, clientId },
    {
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
    { op: 'create_session', payload: row }
  )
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

export function logSet(values: SetValues): boolean {
  const workout = state.active
  const exercise = workout?.exercises.find((item) => item.key === workout.currentKey)
  if (!workout || !exercise) return false
  const row = buildSetRow(workout, exercise, values, crypto.randomUUID())
  const now = Date.now()
  return update(
    (current) => ({
      ...current,
      sets: [...current.sets, { exerciseKey: exercise.key, row }],
      extraKeys: current.extraKeys.filter((key) => key !== exercise.key),
      lastActivityAt: new Date(now).toISOString(),
      rest: { startedAt: now, endsAt: now + REST_SECONDS * 1000 },
    }),
    { op: 'create_set', payload: row, mutationId: row.client_mutation_id }
  )
}

/** Takes back the last set, wherever it was logged, and returns to its exercise. */
export function undoLastSet(): void {
  const active = state.active
  const last = active?.sets.at(-1)
  if (!active || !last) return
  const input: DeleteWorkoutSetInput = {
    client_id: last.row.client_id,
    session_id: active.id,
    client_mutation_id: last.row.client_mutation_id,
  }
  update(
    (workout) => ({
      ...workout,
      currentKey: last.exerciseKey,
      sets: workout.sets.slice(0, -1),
      rest: null,
    }),
    { op: 'delete_set', payload: input, mutationId: last.row.client_mutation_id }
  )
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
export function finishWorkout(difficulty: number | null): boolean {
  const workout = state.active
  if (!workout) return false
  const now = new Date()
  const endedAt =
    daysBetween(new Date(workout.startedAt), now) > 0 ? workout.lastActivityAt : now.toISOString()
  const input: CompleteWorkoutSessionInput = {
    id: workout.id,
    ended_at: endedAt,
    perceived_difficulty: difficulty,
  }
  return commit(
    workout,
    null,
    { op: 'complete_session', payload: input },
    { endedAt, setCount: countedSets(workout.sets) }
  )
}
