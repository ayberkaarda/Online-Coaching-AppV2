'use client'

// The latest workouts, one line per exercise. A workout without a finish stamp stays marked.

import type { JSX } from 'react'

import { groupLogsIntoSessions, useWorkoutLogs } from '@repo/api-client'
import type { WorkoutLog } from '@repo/types'

import { QueryState, SkeletonTable } from '@/components/ui'
import { capitalize, formatNumber, formatWhen } from '@/lib/format'

const MAX_SESSIONS = 10

function byExercise(sets: readonly WorkoutLog[]): { name: string; sets: WorkoutLog[] }[] {
  const names = [...new Set(sets.map((set) => set.exercise_name))]
  return names.map((name) => ({
    name,
    sets: sets
      .filter((set) => set.exercise_name === name)
      .sort((a, b) => (a.set_number ?? 0) - (b.set_number ?? 0)),
  }))
}

const describeSet = (set: WorkoutLog): string =>
  `${set.weight_kg ? `${formatNumber(set.weight_kg)} × ` : ''}${set.reps ?? '-'}${set.weight_kg ? '' : ' tekrar'}`

export function SessionHistory({ clientId }: { clientId: string }): JSX.Element {
  const logsQuery = useWorkoutLogs(clientId)
  const sessions = groupLogsIntoSessions(logsQuery.data)

  return (
    <section aria-labelledby="sessions-title" className="max-w-3xl space-y-3">
      <h2 id="sessions-title" className="text-20 font-bold text-fg">
        Son antrenmanlar
      </h2>
      <QueryState
        isLoading={logsQuery.isLoading}
        isError={logsQuery.isError}
        error={logsQuery.error}
        onRetry={() => void logsQuery.refetch()}
        skeleton={<SkeletonTable rows={6} cols={2} />}
      >
        {sessions.length === 0 ? (
          <p className="border-t border-border py-6 text-base text-fg">Henüz set kaydı yok.</p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {sessions.slice(0, MAX_SESSIONS).map((session) => (
              <li key={session.key} className="py-4">
                <h3 className="flex flex-wrap items-baseline justify-between gap-x-4 text-base font-bold text-fg">
                  {capitalize(formatWhen(session.sortedAt))}
                  <span className="text-sm font-normal text-fg-muted">
                    {session.sets.length} set
                    {session.completedAt === null ? ', bitirilmedi' : ', tamamlandı'}
                  </span>
                </h3>
                <dl className="mt-1">
                  {byExercise(session.sets).map((exercise) => (
                    <div
                      key={exercise.name}
                      className="flex flex-wrap justify-between gap-x-6 py-1 text-base"
                    >
                      <dt className="min-w-0 [overflow-wrap:anywhere] text-fg">{exercise.name}</dt>
                      <dd className="flex flex-wrap gap-x-4 font-mono text-fg">
                        {exercise.sets.map((set) => (
                          <span key={set.id} className="whitespace-nowrap">
                            {describeSet(set)}
                          </span>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </section>
  )
}
