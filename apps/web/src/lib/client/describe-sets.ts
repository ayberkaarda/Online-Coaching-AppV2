import { formatNumber } from '@/lib/format'

interface DoneSet {
  weight_kg: number | null
  reps: number | null
}

/** "60 × 8, 60 × 8, 57,5 × 7"; `null` when there is no earlier workout. */
export function describeSets(sets: readonly DoneSet[]): string | null {
  if (sets.length === 0) return null
  return sets
    .map((set) =>
      set.weight_kg
        ? `${formatNumber(set.weight_kg)} × ${set.reps ?? '-'}`
        : `${set.reps ?? '-'} tekrar`
    )
    .join(', ')
}
