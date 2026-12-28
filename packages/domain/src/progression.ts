// Weight progression rule ("double progression"): add weight only after the client has
// completed every target set and rep with something left, take weight off after they miss
// the target twice in a row. The result is a suggestion; the coach decides.

/** One logged set. Only `working` sets count; warm-ups and drop sets are ignored. */
export interface ProgressionSet {
  weightKg: number | null
  reps: number | null
  /** 1..10, or null when the client did not enter it. */
  rpe: number | null
  setType: string
  /** Sets of the same workout share this value (session id or calendar day). */
  sessionKey: string
  /** ISO timestamp. */
  loggedAt: string
}

export interface ProgressionTarget {
  sets: number | null
  reps: number | null
}

export type ProgressionReason =
  /** Every target set done at RPE 8 or below. */
  | 'target-met-with-reserve'
  /** Every target set done in two workouts in a row, without RPE data. */
  | 'target-met-twice'
  /** Target missed in two workouts in a row at the same weight. */
  | 'target-missed-twice'

export interface ProgressionSuggestion {
  direction: 'increase' | 'decrease'
  fromWeightKg: number
  toWeightKg: number
  reason: ProgressionReason
  /** Timestamp of the newest set the suggestion is based on. */
  evidenceAt: string
}

/** Smallest plate step on a barbell: two 1.25 kg plates. */
export const WEIGHT_STEP_KG = 2.5
const INCREASE_RATIO = 0.025
const DECREASE_RATIO = 0.1
const MAX_RPE_FOR_INCREASE = 8

interface Session {
  weightKg: number
  met: boolean
  /** Highest RPE at the working weight, or null when at least one set has none. */
  maxRpe: number | null
  lastLoggedAt: string
}

function toSessions(
  sets: readonly ProgressionSet[],
  targetSets: number,
  targetReps: number
): Session[] {
  const groups = new Map<
    string,
    { weightKg: number; reps: number; rpe: number | null; at: string }[]
  >()
  for (const set of sets) {
    if (set.setType !== 'working' || !set.weightKg || !set.reps) continue
    const group = groups.get(set.sessionKey) ?? []
    group.push({ weightKg: set.weightKg, reps: set.reps, rpe: set.rpe, at: set.loggedAt })
    groups.set(set.sessionKey, group)
  }

  return [...groups.values()]
    .map((group) => {
      const weightKg = Math.max(...group.map((set) => set.weightKg))
      const top = group.filter((set) => set.weightKg === weightKg)
      const rpes = top.map((set) => set.rpe).filter((rpe): rpe is number => rpe !== null)
      return {
        weightKg,
        met: top.filter((set) => set.reps >= targetReps).length >= targetSets,
        maxRpe: rpes.length === top.length ? Math.max(...rpes) : null,
        lastLoggedAt: group
          .map((set) => set.at)
          .reduce((a, b) => (Date.parse(a) >= Date.parse(b) ? a : b)),
      }
    })
    .sort((a, b) => Date.parse(b.lastLoggedAt) - Date.parse(a.lastLoggedAt))
}

/**
 * Suggests the next weight for one exercise, or null when there is nothing to change.
 * `sets` may be in any order and may span any period; only the last two workouts matter.
 */
export function suggestProgression(
  sets: readonly ProgressionSet[],
  target: ProgressionTarget
): ProgressionSuggestion | null {
  if (!target.sets || !target.reps) return null

  const [last, previous] = toSessions(sets, target.sets, target.reps)
  if (!last) return null
  const sameWeightBefore = previous?.weightKg === last.weightKg

  const suggest = (
    direction: ProgressionSuggestion['direction'],
    toWeightKg: number,
    reason: ProgressionReason
  ): ProgressionSuggestion => ({
    direction,
    fromWeightKg: last.weightKg,
    toWeightKg,
    reason,
    evidenceAt: last.lastLoggedAt,
  })

  if (last.met) {
    const reason =
      last.maxRpe !== null
        ? last.maxRpe <= MAX_RPE_FOR_INCREASE
          ? 'target-met-with-reserve'
          : null
        : sameWeightBefore && previous.met
          ? 'target-met-twice'
          : null
    if (!reason) return null
    const step = Math.max(
      WEIGHT_STEP_KG,
      Math.round((last.weightKg * INCREASE_RATIO) / WEIGHT_STEP_KG) * WEIGHT_STEP_KG
    )
    return suggest('increase', last.weightKg + step, reason)
  }

  if (!sameWeightBefore || previous.met) return null
  const lowered =
    Math.floor((last.weightKg * (1 - DECREASE_RATIO)) / WEIGHT_STEP_KG) * WEIGHT_STEP_KG
  // Very light weights cannot go one plate step down.
  return lowered > 0 ? suggest('decrease', lowered, 'target-missed-twice') : null
}
