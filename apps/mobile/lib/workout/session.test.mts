import assert from 'node:assert/strict'
import { test } from 'node:test'

const s = await import('./session.ts')

type Exercise = import('./session.ts').WorkoutExercise
type Workout = import('./session.ts').ActiveWorkout
type Log = Parameters<typeof s.previousSets>[0] extends readonly (infer L)[] | null | undefined
  ? L
  : never

const heavy: Exercise = s.toWorkoutExercise({
  planExerciseId: 'row-heavy',
  name: 'Bench Press',
  sets: 2,
  reps: 5,
  weightKg: 80,
  videoUrl: null,
})
const light: Exercise = s.toWorkoutExercise({
  planExerciseId: 'row-light',
  name: 'Bench Press',
  sets: 2,
  reps: 12,
  weightKg: 50,
  videoUrl: null,
})
const workout = (over: Partial<Workout> = {}): Workout => ({
  id: 'w1',
  clientId: 'c1',
  source: 'program',
  startedAt: '2026-01-13T09:00:00Z',
  lastActivityAt: '2026-01-13T09:00:00Z',
  exercises: [heavy, light],
  currentKey: heavy.key,
  sets: [],
  extraKeys: [],
  rest: null,
  ...over,
})
const values = {
  weightKg: 80,
  reps: 5,
  effort: 8,
  scale: 'rpe' as const,
  setType: 'working' as const,
}
const log = (over: Partial<Log>): Log =>
  ({
    id: Math.random().toString(),
    exercise_name: 'Bench Press',
    plan_exercise_id: null,
    session_id: 'old',
    completed_at: null,
    created_at: '2026-01-06T09:00:00Z',
    set_number: 1,
    set_type: 'working',
    weight_kg: 60,
    reps: 5,
    ...over,
  }) as Log

test('the same lift twice in one day is two exercises, each with its own sets', () => {
  assert.notEqual(heavy.key, light.key)
  const row = s.buildSetRow(workout(), heavy, values, 'm1')
  const running = workout({ sets: [{ exerciseKey: heavy.key, row }], currentKey: light.key })
  const second = s.buildSetRow(running, light, { ...values, weightKg: 50 }, 'm2')
  assert.equal(row.plan_exercise_id, 'row-heavy')
  assert.equal(second.plan_exercise_id, 'row-light')
  assert.equal(second.set_number, 1)
  assert.equal(s.nextValues(light, [], [], 'rpe').weightKg, 50)
})

test('effort goes to the chosen scale only', () => {
  const rir = s.buildSetRow(workout(), heavy, { ...values, scale: 'rir', effort: 2 }, 'm1')
  assert.deepEqual([rir.rpe, rir.rir], [null, 2])
  const rpe = s.buildSetRow(workout(), heavy, values, 'm1')
  assert.deepEqual([rpe.rpe, rpe.rir], [8, null])
})

test('last time comes from the same plan row, never from the other day of the lift', () => {
  const ids = ['row-heavy', 'row-light']
  const logs = [
    log({ plan_exercise_id: 'row-light', weight_kg: 50, created_at: '2026-01-10T09:00:00Z' }),
    log({ plan_exercise_id: 'row-heavy', weight_kg: 80, set_number: 2 }),
    log({ plan_exercise_id: 'row-heavy', weight_kg: 77.5, set_number: 1 }),
    log({ plan_exercise_id: 'row-heavy', weight_kg: 40, set_type: 'warmup' }),
  ]
  assert.deepEqual(
    s.previousSets(logs, heavy, ids).map((item) => item.weight_kg),
    [77.5, 80]
  )
  assert.deepEqual(s.previousSets(logs.slice(0, 1), heavy, ids), [])
  // An older plan had other row ids: the name is then the only link.
  assert.equal(s.previousSets([log({ plan_exercise_id: 'archived' })], heavy, ids).length, 1)
  assert.deepEqual(s.previousSets([log({ session_id: 'w1' })], heavy, ids, 'w1'), [])
})

test('warm-ups are logged but do not finish the exercise', () => {
  const add = (current: Workout, setType: 'warmup' | 'working'): Workout => ({
    ...current,
    sets: [
      ...current.sets,
      {
        exerciseKey: heavy.key,
        row: s.buildSetRow(current, heavy, { ...values, setType }, `m${current.sets.length}`),
      },
    ],
  })
  let running = add(add(workout(), 'warmup'), 'working')
  assert.equal(s.isExerciseDone(running, heavy), false)
  running = add(running, 'working')
  assert.equal(s.isExerciseDone(running, heavy), true)
  assert.equal(running.sets.at(-1)?.row.set_number, 3)
  assert.equal(s.nextExercise(running)?.key, light.key)
})

test('progress against the plan counts working sets of planned exercises only', () => {
  const free = s.toWorkoutExercise({
    planExerciseId: null,
    name: 'Barfiks',
    sets: 0,
    reps: 0,
    weightKg: null,
    videoUrl: null,
  })
  let running = workout({ exercises: [heavy, light, free] })
  const add = (exercise: Exercise, setType: 'warmup' | 'working' | 'drop') => {
    const row = s.buildSetRow(running, exercise, { ...values, setType }, 'm')
    running = { ...running, sets: [...running.sets, { exerciseKey: exercise.key, row }] }
  }
  add(heavy, 'warmup')
  add(heavy, 'warmup')
  add(heavy, 'warmup')
  assert.equal(s.plannedSetsDone(running), 0)
  add(heavy, 'working')
  add(heavy, 'drop')
  assert.equal(s.plannedSetsDone(running), 2)
  // An extra set and a free exercise do not stand in for the untouched second exercise.
  add(heavy, 'working')
  add(free, 'working')
  assert.equal(s.plannedSetsDone(running), 2)
  assert.equal(s.countedSets(running.sets), 4)
})

test('a new set starts from the last one and asks for effort again', () => {
  const row = s.buildSetRow(workout(), heavy, { ...values, weightKg: 82.5 }, 'm1')
  const next = s.nextValues(heavy, [{ exerciseKey: heavy.key, row }], [], 'rpe')
  assert.equal(next.weightKg, 82.5)
  assert.equal(next.effort, null)
})

test('steppers land on plate steps and stay inside the column limits', () => {
  assert.equal(s.stepWeight(56, 1), 57.5)
  assert.equal(s.stepWeight(56, -1), 55)
  assert.equal(s.stepWeight(null, 1), 2.5)
  assert.equal(s.stepWeight(0, -1), null)
  assert.equal(s.stepReps(1, -1), 1)
  assert.equal(s.stepEffort(null, 1, 'rpe'), 8)
  assert.equal(s.stepEffort(10, 1, 'rpe'), 10)
  assert.equal(s.stepEffort(1, -1, 'rpe'), null)
  assert.equal(s.stepEffort(0, -1, 'rir'), null)
})
