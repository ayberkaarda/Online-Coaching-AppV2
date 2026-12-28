// Weight over time for the client page. Only measured values are used, nothing is filled in.

import { addDaysIso } from '@repo/api-client/hooks/useProgressEntries'

export interface WeightPoint {
  date: string
  kg: number
}

export function buildWeightPoints(
  entries: readonly { entry_date: string; weight_kg: number | null }[]
): WeightPoint[] {
  return entries
    .flatMap((entry) =>
      entry.weight_kg === null ? [] : [{ date: entry.entry_date, kg: entry.weight_kg }]
    )
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** Change from the first to the last measurement of the last `days` days; null with fewer than two. */
export function weightChange(
  points: readonly WeightPoint[],
  today: string,
  days = 56
): number | null {
  const from = addDaysIso(today, -days)
  const recent = points.filter((point) => point.date >= from)
  const first = recent[0]
  const last = recent.at(-1)
  return first && last && first !== last ? last.kg - first.kg : null
}
