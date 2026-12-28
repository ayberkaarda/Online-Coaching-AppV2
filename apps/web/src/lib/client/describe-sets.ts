import { formatNumber } from '@/lib/format'

interface DoneSet {
  weight_kg: number | null
  reps: number | null
}

/**
 * "55 kg × 6, 6, 5": the weight is written again only when it changes, as in
 * "55 kg × 6, 6; 50 kg × 8". `null` when there is no earlier workout.
 */
export function describeSets(sets: readonly DoneSet[]): string | null {
  const groups: { weight: number | null; reps: string[] }[] = []
  for (const set of sets) {
    const weight = set.weight_kg || null
    const last = groups.at(-1)
    const reps = String(set.reps ?? '-')
    if (last && last.weight === weight) last.reps.push(reps)
    else groups.push({ weight, reps: [reps] })
  }
  if (groups.length === 0) return null
  return groups
    .map(({ weight, reps }) =>
      weight === null
        ? `${reps.join(', ')} tekrar`
        : `${formatNumber(weight)} kg × ${reps.join(', ')}`
    )
    .join('; ')
}
