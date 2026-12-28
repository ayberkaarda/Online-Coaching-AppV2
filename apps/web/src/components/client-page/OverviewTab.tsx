'use client'

// The answer to "how is this client doing": open work first, then the week, weight and food.

import Link from 'next/link'
import type { JSX, ReactNode } from 'react'

import {
  useDailyLogs,
  useNutritionLogs,
  useNutritionTargets,
  useProgressEntries,
  useProgressionSuggestions,
  useWorkoutLogs,
  useWorkoutPlanExercises,
  type CoachQueueItem,
} from '@repo/api-client'
import { toLocalIsoDate } from '@repo/api-client/date'

import { CalorieChart } from '@/components/charts/CalorieChart'
import { WeightChart } from '@/components/charts/WeightChart'
import { WeekTable } from '@/components/client-page/WeekTable'
import { KIND_ICONS } from '@/components/queue/QueueList'
import { QueryState, Skeleton, buttonOutline, buttonPrimary } from '@/components/ui'
import type { ClientTab } from '@/lib/coach/client-tabs'
import { buildWeightPoints } from '@/lib/coach/progress'
import { describeItem, itemId } from '@/lib/coach/queue'
import { averageOf, buildNutritionDays, buildWeek } from '@/lib/coach/week'
import { capitalize, formatDelta, formatInteger, formatWhen } from '@/lib/format'

export interface OverviewTabProps {
  clientId: string
  now: Date
  /** Open work of this client; undefined until the queue is known. */
  waiting: readonly CoachQueueItem[] | undefined
  isWaitingUnknown: boolean
  onOpenTab: (tab: ClientTab, section?: string) => void
}

const WAITING_TEXT = {
  form: { title: 'Form check yanıt bekliyor.', action: 'Formu aç' },
  approval: { title: 'Program onay bekliyor.', action: 'Programı aç' },
  message: { title: 'Cevap bekleyen mesaj var.', action: 'Mesajı aç' },
  silent: { title: 'Bir süredir sessiz.', action: 'Sırada aç' },
} as const

/** What the title does not say yet. */
function waitingDetail(item: CoachQueueItem, now: Date): string {
  if (item.kind === 'silent') return `${capitalize(describeItem(item, now))}.`
  const when = capitalize(formatWhen(item.waitingSince, now))
  return item.kind === 'message' ? `${when}: ${describeItem(item, now)}` : `${when} geldi.`
}

const textButton = 'min-h-11 font-bold text-accent underline-offset-4 hover:underline'

export function OverviewTab({
  clientId,
  now,
  waiting,
  isWaitingUnknown,
  onOpenTab,
}: OverviewTabProps): JSX.Element {
  const today = toLocalIsoDate(now)
  const planQuery = useWorkoutPlanExercises(clientId)
  const logsQuery = useWorkoutLogs(clientId)
  const weightQuery = useProgressEntries(clientId, 90)
  const mealsQuery = useNutritionLogs(clientId)
  const reportsQuery = useDailyLogs(clientId)
  const targetsQuery = useNutritionTargets(clientId)
  const { suggestions, isLoading: isLoadingSuggestions } = useProgressionSuggestions(clientId)

  const weights = buildWeightPoints(weightQuery.data ?? [])
  const nutrition = buildNutritionDays(mealsQuery.data ?? [], reportsQuery.data ?? [], today)
  const averageKcal = averageOf(nutrition, 'kcal')
  const targets = targetsQuery.data

  return (
    <div className="space-y-9">
      {isWaitingUnknown ? (
        <p role="alert" className="flex min-h-17 items-center text-base text-fg">
          Bekleyen işler okunamadı. Sıra ekranından yeniden dene.
        </p>
      ) : !waiting || isLoadingSuggestions ? (
        <Skeleton className="h-17 w-full" />
      ) : waiting.length > 0 || suggestions.length > 0 ? (
        <ul className="space-y-2">
          {waiting.map((item, index) => {
            const Icon = KIND_ICONS[item.kind]
            const text = WAITING_TEXT[item.kind]
            return (
              <li
                key={item.key}
                className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-control bg-surface-sunken p-3 pl-4"
              >
                <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-fg" />
                <p className="min-w-0 flex-1 basis-56 text-base text-fg">
                  <strong className="font-bold">{text.title}</strong>{' '}
                  <span className="line-clamp-2 [overflow-wrap:anywhere] sm:inline">
                    {waitingDetail(item, now)}
                  </span>
                </p>
                <Link
                  href={`/?item=${encodeURIComponent(itemId(item))}`}
                  className={index === 0 ? buttonPrimary : buttonOutline}
                >
                  {text.action}
                </Link>
              </li>
            )
          })}
          {suggestions.length > 0 ? (
            <li className="flex flex-wrap items-center justify-between gap-x-4 rounded-control bg-surface-sunken px-4 py-1.5 text-base text-fg">
              {suggestions.length} hareket için ağırlık önerisi var.
              <button
                type="button"
                onClick={() => onOpenTab('workout', 'suggestions')}
                className={textButton}
              >
                Önerilere bak
              </button>
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="flex min-h-17 items-center rounded-control bg-surface-sunken px-4 text-base text-fg">
          Bu danışan için bekleyen iş yok.
        </p>
      )}

      <Section
        title="Bu hafta"
        aside={
          <button type="button" onClick={() => onOpenTab('workout')} className={textButton}>
            Programı düzenle
          </button>
        }
      >
        <QueryState
          isLoading={planQuery.isLoading || logsQuery.isLoading}
          isError={planQuery.isError || logsQuery.isError}
          error={planQuery.error ?? logsQuery.error}
          onRetry={() => {
            void planQuery.refetch()
            void logsQuery.refetch()
          }}
          skeleton={<Skeleton className="h-[29rem] w-full sm:h-96" />}
        >
          <WeekTable days={buildWeek(planQuery.data ?? [], logsQuery.data ?? [], today)} />
        </QueryState>
      </Section>

      <div className="grid gap-x-10 gap-y-9 @2xl:grid-cols-2">
        <Section
          title="Kilo"
          aside={
            weights.length > 1 ? (
              <p className="text-sm text-fg-muted">son {weights.length} ölçüm, kg</p>
            ) : null
          }
        >
          <QueryState
            isLoading={weightQuery.isLoading}
            isError={weightQuery.isError}
            error={weightQuery.error}
            onRetry={() => void weightQuery.refetch()}
            skeleton={<Skeleton className="h-48 w-full" />}
          >
            <WeightChart points={weights} />
          </QueryState>
        </Section>

        <Section
          title="Beslenme"
          aside={
            averageKcal === null ? null : (
              <p className="text-sm text-fg-muted">
                günde ortalama {formatInteger(averageKcal)} kcal
              </p>
            )
          }
        >
          <QueryState
            isLoading={mealsQuery.isLoading || reportsQuery.isLoading || targetsQuery.isLoading}
            isError={mealsQuery.isError || reportsQuery.isError || targetsQuery.isError}
            error={mealsQuery.error ?? reportsQuery.error ?? targetsQuery.error}
            onRetry={() => {
              void mealsQuery.refetch()
              void reportsQuery.refetch()
              void targetsQuery.refetch()
            }}
            skeleton={<Skeleton className="h-[18.5rem] w-full" />}
          >
            <CalorieChart days={nutrition} target={targets?.kcal ?? null} />
            {averageKcal === null ? null : (
              <dl className="mt-3">
                <MacroRow
                  label="Protein"
                  value={averageOf(nutrition, 'protein')}
                  target={targets?.protein_g ?? null}
                />
                <MacroRow
                  label="Karbonhidrat"
                  value={averageOf(nutrition, 'carb')}
                  target={targets?.carb_g ?? null}
                />
                <MacroRow
                  label="Yağ"
                  value={averageOf(nutrition, 'fat')}
                  target={targets?.fat_g ?? null}
                />
              </dl>
            )}
          </QueryState>
        </Section>
      </div>
    </div>
  )
}

function Section({
  title,
  aside,
  children,
}: {
  title: string
  aside: ReactNode
  children: ReactNode
}): JSX.Element {
  return (
    <section className="min-w-0 space-y-2">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <h2 className="text-20 font-bold text-fg">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

function MacroRow({
  label,
  value,
  target,
}: {
  label: string
  value: number | null
  target: number | null
}): JSX.Element {
  return (
    <div className="grid grid-cols-[1fr_auto_6.5rem] items-baseline gap-3 py-1 text-base">
      <dt className="text-fg">{label}</dt>
      <dd className="font-mono font-bold text-fg">
        {value === null ? '-' : `${formatInteger(value)} g`}
      </dd>
      <dd className="text-right text-sm text-fg-muted">
        {value === null || target === null
          ? 'hedef yok'
          : Math.round(value - target) === 0
            ? 'hedefte'
            : formatDelta(Math.round(value - target), 'g')}
      </dd>
    </div>
  )
}
