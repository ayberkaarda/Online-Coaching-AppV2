'use client'

import type { JSX } from 'react'

import { PageHeading } from '@/components/client/PageHeading'
import { DailyReportForm } from '@/components/client/daily/DailyReportForm'
import { DailyReportsTab } from '@/components/client-page/DailyReportsTab'

/** The daily report and the earlier ones next to it. */
export function ClientDaily({ clientId, now }: { clientId: string; now: Date }): JSX.Element {
  return (
    <div className="@container space-y-6">
      <PageHeading title="Günlük rapor" />
      <div className="grid items-start gap-x-12 gap-y-10 @3xl:grid-cols-[20rem_minmax(0,1fr)]">
        <DailyReportForm clientId={clientId} />
        <div className="@container min-w-0">
          <DailyReportsTab
            clientId={clientId}
            now={now}
            title="Gönderdiğin raporlar"
            emptyText="Henüz rapor göndermedin."
          />
        </div>
      </div>
    </div>
  )
}
