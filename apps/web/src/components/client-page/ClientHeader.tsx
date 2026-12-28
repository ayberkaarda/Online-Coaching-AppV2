'use client'

import { ArrowLeft } from 'lucide-react'
import type { JSX } from 'react'

import { useMesocycles, useProgressEntries, useWorkoutLogs } from '@repo/api-client'
import { toLocalIsoDate } from '@repo/api-client/date'
import type { Profile } from '@repo/types'

import { GOAL_LABELS } from '@/components/training/labels'
import { nameOf } from '@/lib/coach/clients'
import { buildWeightPoints, weightChange } from '@/lib/coach/progress'
import { findTopSet } from '@/lib/coach/week'
import { formatDelta, formatInteger, formatKg } from '@/lib/format'

const EIGHT_WEEKS_MS = 56 * 86_400_000

export interface ClientHeaderProps {
  profile: Profile
  now: Date
  onBack: () => void
}

export function ClientHeader({ profile, now, onBack }: ClientHeaderProps): JSX.Element {
  const { data: entries } = useProgressEntries(profile.id, 90)
  const { data: blocks, isLoading: isLoadingBlocks } = useMesocycles(profile.id)
  const { data: logs } = useWorkoutLogs(profile.id)

  const weights = buildWeightPoints(entries ?? [])
  const weight = weights.at(-1)
  const change = weightChange(weights, toLocalIsoDate(now))
  const topSet = findTopSet(
    (logs ?? []).filter((log) => now.getTime() - Date.parse(log.created_at) < EIGHT_WEEKS_MS)
  )
  const block = blocks?.[0]

  // Always the same four, so nothing below moves when a value arrives.
  const stats: { label: string; value: string }[] = [
    { label: 'Kilo', value: weight ? formatKg(weight.kg) : '-' },
    { label: '8 haftada', value: change === null ? '-' : formatDelta(change) },
    { label: 'Seri', value: `${formatInteger(profile.current_streak)} gün` },
    {
      label: topSet ? `En ağır, ${topSet.name}` : 'En ağır set',
      value: topSet ? formatKg(topSet.weightKg) : '-',
    },
  ]

  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="min-w-0">
        <button
          type="button"
          onClick={onBack}
          className="-ml-1 inline-flex min-h-11 items-center gap-2 text-base font-bold text-accent md:hidden"
        >
          <ArrowLeft aria-hidden="true" className="h-5 w-5 shrink-0" />
          Danışanlar
        </button>
        <h1 className="text-31 font-extrabold [overflow-wrap:anywhere] text-fg">
          {nameOf(profile)}
        </h1>
        <p className="text-base text-fg-muted">
          {!profile.is_active
            ? 'Hesabı pasif.'
            : block
              ? `${GOAL_LABELS[block.goal]}. ${block.name}, ${block.weeks} hafta.`
              : isLoadingBlocks
                ? '\u00a0'
                : 'Tanımlı antrenman bloğu yok.'}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-7 gap-y-3 max-sm:w-full sm:flex sm:flex-wrap">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt className="max-w-40 truncate text-sm text-fg-muted" title={stat.label}>
              {stat.label}
            </dt>
            <dd className="font-mono text-20 leading-snug font-bold whitespace-nowrap text-fg">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </header>
  )
}
