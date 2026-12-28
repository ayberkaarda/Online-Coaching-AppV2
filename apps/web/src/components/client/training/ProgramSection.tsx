'use client'

// The program the coach approved, read only. Today comes first, the other days follow in the
// order of the week.

import { Download } from 'lucide-react'
import type { JSX } from 'react'

import {
  groupPlanByDay,
  rowsToSessionExercises,
  useWorkoutLogs,
  useWorkoutPlanExercises,
  type PlanDayRows,
} from '@repo/api-client'
import { dayNameOf } from '@repo/domain'

import { PlannedExercise } from '@/components/client/training/PlannedExercise'
import {
  EmptyState,
  QueryState,
  SkeletonTable,
  buttonOutline,
  buttonPrimary,
} from '@/components/ui'
import { useImageExport } from '@/lib/use-image-export'

export interface ProgramSectionProps {
  clientId: string
  now: Date
  onStartWorkout: () => void
}

export function ProgramSection({
  clientId,
  now,
  onStartWorkout,
}: ProgramSectionProps): JSX.Element {
  const planQuery = useWorkoutPlanExercises(clientId)
  // Last time's values are an extra: the first answer is awaited, so the rows do not grow
  // afterwards, but a failed read never holds the program back.
  const logsQuery = useWorkoutLogs(clientId)
  const logs = logsQuery.data ?? []
  const { ref, download } = useImageExport<HTMLDivElement>('workout')

  const today = dayNameOf(now)
  const days = groupPlanByDay(planQuery.data)
  const planRowIds = (planQuery.data ?? []).map((row) => row.id)
  const todayGroup = days.find((group) => group.day === today)
  const otherDays = days.filter((group) => group.day !== today)
  const canStart = rowsToSessionExercises(planQuery.data, today).length > 0
  const rowProps = { logs, planRowIds, now }

  return (
    <QueryState
      isLoading={planQuery.isLoading || (logsQuery.isLoading && logsQuery.failureCount === 0)}
      isError={planQuery.isError}
      error={planQuery.error}
      onRetry={() => void planQuery.refetch()}
      skeleton={<SkeletonTable rows={7} cols={2} />}
    >
      {days.length === 0 ? (
        <EmptyState
          title="Aktif planın yok"
          description="Koçun plan atayınca burada görünür. Taslak bölümünden kendi programını da önerebilirsin."
        />
      ) : (
        <div className="space-y-6">
          <div
            ref={ref}
            className="grid gap-x-12 gap-y-10 bg-canvas @3xl:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]"
          >
            <section aria-labelledby="plan-today">
              <h2 id="plan-today" className="text-25 font-bold text-fg">
                Bugün, {today}
              </h2>
              {todayGroup ? (
                <DayRows group={todayGroup} {...rowProps} />
              ) : (
                <p className="mt-3 border-t border-border py-4 text-base text-fg-muted">
                  Bugün antrenman yok.
                </p>
              )}
              {canStart ? (
                <button
                  type="button"
                  onClick={onStartWorkout}
                  data-html2canvas-ignore
                  className={`${buttonPrimary} mt-4 min-h-14 w-full text-20 sm:w-auto sm:min-w-72`}
                >
                  Antrenmana başla
                </button>
              ) : null}
            </section>
            {otherDays.length > 0 ? (
              <div className="space-y-8">
                {otherDays.map((group) => (
                  <section key={group.day} aria-labelledby={`plan-${group.day}`}>
                    <h2 id={`plan-${group.day}`} className="text-20 font-bold text-fg">
                      {group.day}
                    </h2>
                    <DayRows group={group} {...rowProps} />
                  </section>
                ))}
              </div>
            ) : null}
          </div>
          <button type="button" onClick={download} className={buttonOutline}>
            <Download aria-hidden="true" className="h-5 w-5 shrink-0" />
            Programı görsel olarak indir
          </button>
        </div>
      )}
    </QueryState>
  )
}

function DayRows({
  group,
  ...rowProps
}: { group: PlanDayRows } & Omit<Parameters<typeof PlannedExercise>[0], 'row'>): JSX.Element {
  return (
    <ul className="mt-2 divide-y divide-border border-y border-border">
      {group.rows.map((row) => (
        <PlannedExercise key={row.id} row={row} {...rowProps} />
      ))}
    </ul>
  )
}
