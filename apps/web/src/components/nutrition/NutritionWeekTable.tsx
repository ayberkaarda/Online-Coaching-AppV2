'use client'

import type { JSX } from 'react'

import type { DayName, NutritionPlan } from '@repo/types'

import { QueryState, SkeletonTable, WEEK_TABLE_HEIGHT } from '@/components/ui'
import { formatInteger } from '@/lib/format'
import { DAYS } from '@/lib/utils'

export interface NutritionWeekTableProps {
  plan: NutritionPlan
  onChangeDay: (day: DayName, items: string) => void
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }
}

export function NutritionWeekTable({
  plan,
  onChangeDay,
  query,
}: NutritionWeekTableProps): JSX.Element {
  return (
    <QueryState
      isLoading={query.isLoading}
      isError={query.isError}
      error={query.error}
      skeleton={<SkeletonTable rows={7} cols={3} className={WEEK_TABLE_HEIGHT} />}
      onRetry={() => void query.refetch()}
    >
      <table className="w-full text-left text-sm">
        <caption className="sr-only">
          Haftalık beslenme planı: gün, besinler ve otomatik hesaplanan kalori.
        </caption>
        <thead className="border-b border-border">
          <tr>
            <th scope="col" className="w-24 py-2 pr-2 @xl:w-28">
              Gün
            </th>
            <th scope="col" className="p-3">
              Besinler (ad:gram)
            </th>
            <th scope="col" className="w-20 py-2 text-right @xl:w-28">
              Kalori
            </th>
          </tr>
        </thead>
        <tbody>
          {DAYS.map((day) => (
            <tr key={day} className="border-b border-border">
              <th scope="row" className="py-4 pr-2 text-left align-top text-base font-bold text-fg">
                {day}
              </th>
              <td className="p-2">
                <label htmlFor={`nutrition-${day}`} className="sr-only">
                  {day} besinleri
                </label>
                <textarea
                  id={`nutrition-${day}`}
                  value={plan[day].items}
                  onChange={(e) => onChangeDay(day, e.target.value)}
                  placeholder="Örn. Yulaf:80, Süt:200"
                  className="field-sizing-content min-h-11 w-full resize-none rounded-control border border-transparent bg-transparent p-2 text-base text-fg hover:border-border focus:border-accent"
                />
              </td>
              <td className="py-4 text-right align-top font-mono text-base whitespace-nowrap text-fg">
                {plan[day].total > 0 ? (
                  <>
                    {formatInteger(plan[day].total)}
                    <span className="sr-only"> kcal</span>
                  </>
                ) : (
                  <span className="text-fg-muted">-</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </QueryState>
  )
}
