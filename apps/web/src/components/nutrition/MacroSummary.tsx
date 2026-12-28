'use client'

import type { JSX } from 'react'
import { useMemo } from 'react'

import { sumNutritionLogsForDate, useNutritionLogs, useNutritionTargets } from '@repo/api-client'
import { toLocalIsoDate } from '@repo/api-client/date'

import { QueryState, Skeleton } from '@/components/ui'
import { useNow } from '@/lib/use-now'

import { MacroDashboard } from './MacroDashboard'

const NO_TARGETS = { kcal: null, protein_g: null, carb_g: null, fat_g: null }

/** Today's intake against the targets of one client. */
export function MacroSummary({
  clientId,
  title,
}: {
  clientId: string
  title?: string
}): JSX.Element {
  const targetsQuery = useNutritionTargets(clientId)
  const logsQuery = useNutritionLogs(clientId)
  // The day is an input of the sum: an open tab has to start over at midnight.
  const today = toLocalIsoDate(useNow())
  const totals = useMemo(
    () => sumNutritionLogsForDate(logsQuery.data ?? [], today),
    [logsQuery.data, today]
  )

  return (
    <QueryState
      isLoading={targetsQuery.isLoading || logsQuery.isLoading}
      isError={targetsQuery.isError || logsQuery.isError}
      error={targetsQuery.error ?? logsQuery.error}
      onRetry={() => {
        void targetsQuery.refetch()
        void logsQuery.refetch()
      }}
      skeleton={<Skeleton className="h-[13.5rem] w-full" />}
    >
      <MacroDashboard targets={targetsQuery.data ?? NO_TARGETS} totals={totals} title={title} />
    </QueryState>
  )
}
