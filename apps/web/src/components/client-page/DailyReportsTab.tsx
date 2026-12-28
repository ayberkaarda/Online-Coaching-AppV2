'use client'

import { FileSpreadsheet } from 'lucide-react'
import type { JSX } from 'react'

import { useDailyLogs } from '@repo/api-client'

import { QueryState, SkeletonTable, buttonOutline } from '@/components/ui'
import { formatDayMonth, formatInteger, formatNumber } from '@/lib/format'
import { downloadCSV } from '@/lib/utils'

const COLUMNS = ['Gün', 'Su', 'Sodyum', 'Protein', 'Karb.', 'Yağ'] as const

/** What the client reported each day, one line a day so values can be compared. */
export function DailyReportsTab({
  clientId,
  now,
  title = 'Günlük raporlar',
  emptyText = 'Henüz günlük rapor girmedi.',
}: {
  clientId: string
  now: Date
  title?: string
  emptyText?: string
}): JSX.Element {
  const reportsQuery = useDailyLogs(clientId)
  const reports = reportsQuery.data ?? []

  function handleDownload(): void {
    downloadCSV(
      reports.map((report) => ({
        tarih: report.log_date,
        su_lt: report.water_lt ?? 0,
        sodyum_mg: report.sodium_mg ?? 0,
        protein_g: report.macros.protein,
        karbonhidrat_g: report.macros.carb,
        yag_g: report.macros.fat,
      })),
      'Gunluk_Veriler',
      false
    )
  }

  return (
    <section aria-labelledby="reports-title" className="space-y-3">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
        <h2 id="reports-title" className="text-20 font-bold text-fg">
          {title}
        </h2>
        {reports.length > 0 ? (
          <button type="button" onClick={handleDownload} className={buttonOutline}>
            <FileSpreadsheet aria-hidden="true" className="h-5 w-5 shrink-0" />
            CSV indir
          </button>
        ) : null}
      </div>
      <QueryState
        isLoading={reportsQuery.isLoading}
        isError={reportsQuery.isError}
        error={reportsQuery.error}
        onRetry={() => void reportsQuery.refetch()}
        skeleton={<SkeletonTable rows={7} cols={6} />}
      >
        {reports.length === 0 ? (
          <p className="py-6 text-base text-fg">{emptyText}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm @xl:text-base">
              <caption className="sr-only">Günlük su, sodyum ve makro raporları</caption>
              <thead>
                <tr className="border-b border-border text-sm text-fg-muted">
                  {COLUMNS.map((column, index) => (
                    <th
                      key={column}
                      scope="col"
                      className={`py-2 font-normal ${index === 0 ? 'text-left' : 'pl-2.5 text-right @xl:pl-4'}`}
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.id} className="border-b border-border">
                    <th
                      scope="row"
                      className="py-2.5 text-left font-normal whitespace-nowrap text-fg"
                    >
                      {formatDayMonth(report.log_date, now)}
                    </th>
                    {[
                      report.water_lt === null ? null : `${formatNumber(report.water_lt)} L`,
                      report.sodium_mg === null ? null : `${formatInteger(report.sodium_mg)} mg`,
                      `${formatInteger(report.macros.protein)} g`,
                      `${formatInteger(report.macros.carb)} g`,
                      `${formatInteger(report.macros.fat)} g`,
                    ].map((value, index) => (
                      <td
                        key={COLUMNS[index + 1]}
                        className={`py-2.5 pl-2.5 text-right font-mono whitespace-nowrap @xl:pl-4 ${value === null ? 'text-fg-muted' : 'text-fg'}`}
                      >
                        {value ?? '-'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryState>
    </section>
  )
}
