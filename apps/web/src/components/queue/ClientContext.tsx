'use client'

// What the coach would otherwise have to open the client page for. Beside the work on wide
// screens, below it everywhere else.

import type { JSX, ReactNode } from 'react'

import {
  groupLogsIntoSessions,
  useDailyLogs,
  useNutritionLogs,
  useNutritionTargets,
  useProfile,
  useWorkoutLogs,
  useWorkoutPlanExercises,
  type CoachQueueItem,
} from '@repo/api-client'
import { toLocalIsoDate } from '@repo/api-client/date'
import type { WorkoutLog } from '@repo/types'

import { SkeletonText } from '@/components/ui'
import { KIND_LABELS, describeItem } from '@/lib/coach/queue'
import { averageOf, buildNutritionDays, findTopSet, trainingDays } from '@/lib/coach/week'
import { formatDaysAgo, formatInteger, formatNumber, formatWhen } from '@/lib/format'

export interface ClientContextProps {
  clientId: string
  now: Date
  /** Other open work of the same client. */
  others: readonly CoachQueueItem[]
}

const MAX_EXERCISES = 4

/** The best set of each exercise, in the order they were done. */
function topSets(sets: readonly WorkoutLog[]): [string, string][] {
  const names = [...new Set(sets.map((set) => set.exercise_name))].slice(0, MAX_EXERCISES)
  return names.map((name) => {
    const own = sets.filter((set) => set.exercise_name === name)
    const top = findTopSet(own)
    if (!top) return [name, `${own.length} set`]
    return [name, `${formatNumber(top.weightKg)}${top.reps ? ` × ${top.reps}` : ' kg'}`]
  })
}

function against(value: number | null, target: number | null, unit = ''): string {
  if (value === null) return 'kayıt yok'
  return `${formatInteger(value)}${target === null ? '' : ` / ${formatInteger(target)}`}${unit}`
}

export function ClientContext({ clientId, now, others }: ClientContextProps): JSX.Element {
  const profileQuery = useProfile(clientId)
  const planQuery = useWorkoutPlanExercises(clientId)
  const workoutQuery = useWorkoutLogs(clientId)
  const mealsQuery = useNutritionLogs(clientId)
  const reportsQuery = useDailyLogs(clientId)
  const targetsQuery = useNutritionTargets(clientId)
  const queries = [profileQuery, planQuery, workoutQuery, mealsQuery, reportsQuery, targetsQuery]

  const today = toLocalIsoDate(now)
  const lastSession = groupLogsIntoSessions(workoutQuery.data)[0]
  const training = trainingDays(planQuery.data ?? [], workoutQuery.data ?? [], today)
  const nutrition = buildNutritionDays(mealsQuery.data ?? [], reportsQuery.data ?? [], today)
  const targets = targetsQuery.data

  return (
    <aside
      aria-label="Danışan özeti"
      className="mt-10 max-w-3xl space-y-6 border-t border-border pt-6 min-[1200px]:mt-0 min-[1200px]:w-60 min-[1200px]:shrink-0 min-[1200px]:border-0 min-[1200px]:pt-0"
    >
      {others.map((other) => (
        <Section
          key={other.key}
          title={`${KIND_LABELS[other.kind]}, ${formatWhen(other.waitingSince, now)}`}
        >
          <p className="line-clamp-4 text-base [overflow-wrap:anywhere] text-fg">
            {describeItem(other, now)}
          </p>
        </Section>
      ))}

      {queries.some((query) => query.isLoading) ? (
        <SkeletonText lines={8} />
      ) : queries.some((query) => query.isError) ? (
        // Half a summary would read as "nothing was logged".
        <p className="text-base text-fg-muted">Danışan özeti yüklenemedi.</p>
      ) : (
        <>
          <Section
            title={
              lastSession
                ? `Son antrenman, ${formatDaysAgo(lastSession.sortedAt, now)}`
                : 'Son antrenman'
            }
          >
            {lastSession ? (
              <Facts rows={topSets(lastSession.sets)} />
            ) : (
              <p className="text-base text-fg-muted">Kayıtlı antrenman yok.</p>
            )}
          </Section>
          <Section title="Son 7 gün">
            <Facts
              rows={[
                [
                  'Antrenman',
                  training.planned > 0
                    ? `${training.done} / ${training.planned} gün`
                    : `${training.done} gün`,
                ],
                ['Günlük kalori', against(averageOf(nutrition, 'kcal'), targets?.kcal ?? null)],
                [
                  'Günlük protein',
                  against(averageOf(nutrition, 'protein'), targets?.protein_g ?? null, ' g'),
                ],
                ['Seri', `${formatInteger(profileQuery.data?.current_streak ?? 0)} gün`],
              ]}
            />
          </Section>
        </>
      )}
    </aside>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <section className="space-y-1">
      <h3 className="text-base font-bold text-fg">{title}</h3>
      {children}
    </section>
  )
}

function Facts({ rows }: { rows: readonly (readonly [string, string])[] }): JSX.Element {
  return (
    <dl>
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-3 py-1 text-base">
          <dt className="min-w-0 truncate text-fg-muted" title={label}>
            {label}
          </dt>
          <dd className="shrink-0 font-mono font-bold whitespace-nowrap text-fg">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
