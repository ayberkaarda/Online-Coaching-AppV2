import { describe, expect, it } from 'vitest'

import { previousSets, targetText, type HistorySet, type PlannedTarget } from './prescription'

const target = (over: Partial<PlannedTarget> = {}): PlannedTarget => ({
  target_reps: 8,
  target_weight_kg: null,
  target_percent_1rm: null,
  target_rpe: null,
  ...over,
})

describe('targetText', () => {
  it('is null when the coach set no target', () => {
    expect(targetText(target())).toBeNull()
  })

  it('names every target that is set', () => {
    expect(targetText(target({ target_weight_kg: 57.5 }))).toBe('57,5 kg')
    expect(targetText(target({ target_percent_1rm: 75, target_rpe: 8 }))).toBe(
      'maksimumun %75’i, RPE 8'
    )
  })

  it('adds the percentage behind an effort when it can be worked out', () => {
    expect(targetText(target({ target_rpe: 8 }))).toBe('RPE 8, yaklaşık %75')
    expect(targetText(target({ target_rpe: 8, target_reps: null }))).toBe('RPE 8')
    expect(targetText(target({ target_rpe: 0 }))).toBe('RPE 0')
    expect(targetText(target({ target_rpe: 11 }))).toBe('RPE 11')
  })
})

const log = (over: Partial<HistorySet> & { id?: string } = {}): HistorySet & { id: string } => ({
  id: 'a',
  exercise_name: 'Bench Press',
  plan_exercise_id: 'heavy',
  session_id: 's1',
  completed_at: null,
  created_at: '2026-01-05T09:00:00Z',
  set_number: 1,
  set_type: 'working',
  reps: 5,
  ...over,
})
const bench = { planExerciseId: 'heavy', name: 'Bench Press' }
const ids = ['heavy', 'light']

describe('previousSets', () => {
  it('is empty without a history', () => {
    expect(previousSets(undefined, bench, ids)).toEqual([])
    expect(previousSets([], bench, ids)).toEqual([])
  })

  it('takes the newest workout only, in the order of the sets', () => {
    const logs = [
      log({ id: 'old', created_at: '2026-01-01T09:00:00Z', session_id: 's0' }),
      log({ id: 'second', set_number: 2, created_at: '2026-01-05T09:05:00Z' }),
      log({ id: 'first', set_number: 1 }),
      log({ id: 'warm', set_type: 'warmup' }),
      log({ id: 'empty', reps: null }),
    ]
    expect(previousSets(logs, bench, ids).map((item) => item.id)).toEqual(['first', 'second'])
  })

  it('keeps the entry order when sets carry no number', () => {
    const logs = [
      log({ id: 'b', set_number: null, created_at: '2026-01-05T09:05:00Z' }),
      log({ id: 'a', set_number: null }),
    ]
    expect(previousSets(logs, bench, ids).map((item) => item.id)).toEqual(['a', 'b'])
  })

  it('groups workouts without a session by their finish stamp, then by day', () => {
    const stamped = [
      log({ id: 'a', session_id: null, completed_at: '2026-01-05T10:00:00Z' }),
      log({
        id: 'b',
        session_id: null,
        completed_at: '2026-01-03T10:00:00Z',
        created_at: '2026-01-03T10:00:00Z',
      }),
    ]
    expect(previousSets(stamped, bench, ids).map((item) => item.id)).toEqual(['a'])
    const loose = [
      log({ id: 'a', session_id: null }),
      log({ id: 'b', session_id: null, created_at: '2026-01-03T10:00:00Z' }),
    ]
    expect(previousSets(loose, bench, ids).map((item) => item.id)).toEqual(['a'])
  })

  it('falls back to the name, but never to another row of the same plan', () => {
    expect(previousSets([log({ plan_exercise_id: 'light' })], bench, ids)).toEqual([])
    expect(previousSets([log({ plan_exercise_id: 'archived' })], bench, ids)).toHaveLength(1)
    const free = { planExerciseId: null, name: ' bench press ' }
    expect(previousSets([log({ plan_exercise_id: null })], free, ids)).toHaveLength(1)
  })

  it('leaves out the workout that is running', () => {
    expect(previousSets([log()], bench, ids, 's1')).toEqual([])
  })
})
