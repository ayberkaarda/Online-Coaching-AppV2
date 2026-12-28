'use client'

import type { JSX } from 'react'
import { useMemo } from 'react'

import { sumNutritionLogsForDate, useNutritionLogs, useNutritionTargets } from '@repo/api-client'
import { todayIsoDate } from '@repo/api-client/date'

import { QueryState } from '@/components/ui'

import { MacroDashboard } from './MacroDashboard'

const NO_TARGETS = { kcal: null, protein_g: null, carb_g: null, fat_g: null }

/** Today's intake against the targets of one client. */
export function MacroSummary({
  clientId,
  plain,
}: {
  clientId: string
  plain?: boolean
}): JSX.Element {
  const targetsQuery = useNutritionTargets(clientId)
  const logsQuery = useNutritionLogs(clientId)
  const totals = useMemo(
    () => sumNutritionLogsForDate(logsQuery.data ?? [], todayIsoDate()),
    [logsQuery.data]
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
    >
      <MacroDashboard targets={targetsQuery.data ?? NO_TARGETS} totals={totals} plain={plain} />
    </QueryState>
  )
}
