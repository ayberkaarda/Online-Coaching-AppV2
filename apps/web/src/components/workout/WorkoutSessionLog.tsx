'use client'

import { ClipboardList } from 'lucide-react'
import type { JSX } from 'react'
import { useMemo } from 'react'

import { groupLogsIntoSessions, useWorkoutLogs } from '@repo/api-client'

import { QueryState } from '@/components/ui'
import { capitalize, formatNumber, formatWhen } from '@/lib/format'

/** The last five workouts, set by set. Workouts without a finish stamp are shown as open. */
export function WorkoutSessionLog({ clientId }: { clientId: string | undefined }): JSX.Element {
  const logsQuery = useWorkoutLogs(clientId)
  const sessions = useMemo(() => groupLogsIntoSessions(logsQuery.data), [logsQuery.data])

  return (
    <section className="rounded-panel border border-border bg-surface p-5">
      <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-fg">
        <ClipboardList aria-hidden="true" className="h-4 w-4 shrink-0" /> Antrenman Kayıtları
      </h4>
      <QueryState
        isLoading={logsQuery.isLoading}
        isError={logsQuery.isError}
        error={logsQuery.error}
        isEmpty={sessions.length === 0}
        emptyMessage="Henüz set kaydı yok."
        onRetry={() => void logsQuery.refetch()}
      >
        <ul className="space-y-4">
          {sessions.slice(0, 5).map((session) => (
            <li key={session.key} className="rounded-card border border-border bg-canvas p-4">
              <p className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-fg-muted">
                <span className="font-mono text-fg tabular-nums">
                  {capitalize(formatWhen(session.sortedAt))}
                </span>
                <span>·</span>
                <span>{session.sets.length} set</span>
                <span>·</span>
                <span className={session.completedAt === null ? 'text-warning' : 'text-success'}>
                  {session.completedAt === null ? 'Bitirilmedi' : 'Tamamlandı'}
                </span>
              </p>
              <ul className="space-y-1">
                {session.sets.map((set) => (
                  <li key={set.id} className="flex flex-wrap gap-2 text-xs text-fg">
                    <span className="font-mono text-fg-muted tabular-nums">
                      {set.set_number ?? '-'}.
                    </span>
                    <span className="font-semibold">{set.exercise_name}</span>
                    <span className="font-mono text-fg-muted tabular-nums">
                      {set.weight_kg === null ? '-' : formatNumber(set.weight_kg)} kg x{' '}
                      {set.reps ?? '-'}
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </QueryState>
    </section>
  )
}
