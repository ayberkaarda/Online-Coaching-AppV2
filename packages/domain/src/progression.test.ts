import { describe, expect, it } from 'vitest'

import { suggestProgression, type ProgressionSet } from './progression'

const target = { sets: 3, reps: 8 }

function workout(
  day: number,
  weightKg: number,
  reps: number[],
  rpe: number | null = null,
  setType = 'working'
): ProgressionSet[] {
  const date = `2026-01-${String(day).padStart(2, '0')}`
  return reps.map((count, index) => ({
    weightKg,
    reps: count,
    rpe,
    setType,
    sessionKey: date,
    loggedAt: `${date}T10:0${index}:00Z`,
  }))
}

describe('suggestProgression', () => {
  it('adds one plate step after one workout with reserve', () => {
    expect(suggestProgression(workout(5, 60, [8, 8, 9], 8), target)).toEqual({
      direction: 'increase',
      fromWeightKg: 60,
      toWeightKg: 62.5,
      reason: 'target-met-with-reserve',
      evidenceAt: '2026-01-05T10:02:00Z',
    })
  })

  it('scales the step with heavy weights', () => {
    expect(suggestProgression(workout(5, 200, [8, 8, 8], 7), target)?.toWeightKg).toBe(205)
  })

  it('stays put when the target was met at a hard effort', () => {
    expect(suggestProgression(workout(5, 60, [8, 8, 8], 9), target)).toBeNull()
  })

  it('needs two workouts at the same weight when there is no effort data', () => {
    const last = workout(8, 60, [8, 8, 8])
    expect(suggestProgression(last, target)).toBeNull()
    expect(suggestProgression([...workout(5, 57.5, [8, 8, 8]), ...last], target)).toBeNull()
    expect(suggestProgression([...workout(5, 60, [8, 8, 7]), ...last], target)).toBeNull()
    expect(suggestProgression([...workout(5, 60, [8, 8, 8]), ...last], target)).toMatchObject({
      toWeightKg: 62.5,
      reason: 'target-met-twice',
    })
  })

  it('treats partly entered effort as missing', () => {
    const sets = workout(5, 60, [8, 8, 8], 7)
    sets[1] = { ...sets[1]!, rpe: null }
    expect(suggestProgression(sets, target)).toBeNull()
  })

  it('takes about ten percent off after two misses at the same weight', () => {
    const sets = [...workout(5, 60, [8, 7, 6]), ...workout(8, 60, [7, 6, 6])]
    expect(suggestProgression(sets, target)).toEqual({
      direction: 'decrease',
      fromWeightKg: 60,
      toWeightKg: 52.5,
      reason: 'target-missed-twice',
      evidenceAt: '2026-01-08T10:02:00Z',
    })
  })

  it('does not react to a single miss', () => {
    const miss = workout(8, 60, [8, 6, 5])
    expect(suggestProgression(miss, target)).toBeNull()
    expect(suggestProgression([...workout(5, 60, [8, 8, 8]), ...miss], target)).toBeNull()
  })

  it('cannot lower a weight that is already one step', () => {
    const sets = [...workout(5, 2.5, [5, 5, 5]), ...workout(8, 2.5, [5, 5, 5])]
    expect(suggestProgression(sets, target)).toBeNull()
  })

  it('ignores warm-ups, drop sets and sets without weight or reps', () => {
    const sets = [
      ...workout(5, 100, [8, 8, 8], 6, 'warmup'),
      ...workout(5, 120, [8, 8, 8], 6, 'drop'),
      ...workout(5, 0, [8, 8, 8], 6),
      { ...workout(5, 60, [8], 6)[0]!, reps: null },
    ]
    expect(suggestProgression(sets, target)).toBeNull()
  })

  it('uses the heaviest weight of the workout and does not depend on input order', () => {
    const sets = [...workout(5, 60, [8, 8, 8], 8), ...workout(5, 50, [12], 6)].reverse()
    expect(suggestProgression(sets, target)?.fromWeightKg).toBe(60)
  })

  it('returns null without data or without a target', () => {
    expect(suggestProgression([], target)).toBeNull()
    expect(suggestProgression(workout(5, 60, [8, 8, 8], 7), { sets: null, reps: 8 })).toBeNull()
    expect(suggestProgression(workout(5, 60, [8, 8, 8], 7), { sets: 3, reps: null })).toBeNull()
  })
})
