import { Video } from 'lucide-react'
import type { JSX } from 'react'

import type { PlanExerciseRow } from '@repo/api-client'
import { previousSets, targetText } from '@repo/domain'
import type { WorkoutLog } from '@repo/types'

import { describeSets } from '@/lib/client/describe-sets'
import { formatDayMonth } from '@/lib/format'

export interface PlannedExerciseProps {
  row: PlanExerciseRow
  logs: readonly WorkoutLog[]
  /** Ids of every row in the plan, so a light day never borrows the values of the heavy day. */
  planRowIds: readonly string[]
  now: Date
}

/** One line of the program: what to do, with which weight, and how it went last time. */
export function PlannedExercise({ row, logs, planRowIds, now }: PlannedExerciseProps): JSX.Element {
  const name = row.name?.trim()
  // The coach may also write free text ("Dinlenme"); it is shown as it is.
  if (!name || !row.target_sets || !row.target_reps) {
    return (
      <li className="py-3 text-base [overflow-wrap:anywhere] text-fg">{row.raw_line.trim()}</li>
    )
  }

  const target = targetText(row)
  const lastSets = previousSets(logs, { planExerciseId: row.id, name }, planRowIds)
  const lastTime = describeSets(lastSets)
  const lastDate = lastSets[0]?.created_at

  return (
    <li className="py-3">
      <div className="flex items-baseline justify-between gap-4 text-base text-fg">
        <h3 className="min-w-0 font-bold [overflow-wrap:anywhere]">{name}</h3>
        <p className="shrink-0 font-mono">
          <span aria-hidden="true">{`${row.target_sets} × ${row.target_reps}`}</span>
          <span className="sr-only">{`${row.target_sets} set, ${row.target_reps} tekrar`}</span>
        </p>
      </div>
      {target ? <p className="text-base text-fg">Hedef {target}</p> : null}
      {lastTime && lastDate ? (
        <p className="text-base text-fg-muted">
          Geçen sefer <span className="font-mono">{lastTime}</span> ({formatDayMonth(lastDate, now)}
          )
        </p>
      ) : null}
      {row.video_url ? (
        <a
          href={row.video_url}
          target="_blank"
          rel="noopener noreferrer"
          className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-control px-2 text-base font-bold text-accent hover:bg-accent-soft"
        >
          <Video aria-hidden="true" className="h-5 w-5 shrink-0" />
          Tekniği izle
          <span className="sr-only">, {name}, yeni sekmede açılır</span>
        </a>
      ) : null}
    </li>
  )
}
