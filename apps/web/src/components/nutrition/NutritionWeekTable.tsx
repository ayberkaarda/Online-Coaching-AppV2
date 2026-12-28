'use client'

import type { JSX } from 'react'

import type { DayName, NutritionPlan } from '@repo/types'

import { QueryState, SkeletonTable } from '@/components/ui'
import { DAYS } from '@/lib/utils'

export interface NutritionWeekTableProps {
  plan: NutritionPlan
  onChangeDay: (day: DayName, items: string) => void
  /** Meals on their own lines instead of one long line. */
  multiline?: boolean
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }
}

export function NutritionWeekTable({
  plan,
  onChangeDay,
  multiline = false,
  query,
}: NutritionWeekTableProps): JSX.Element {
  return (
    <QueryState
      isLoading={query.isLoading}
      isError={query.isError}
      error={query.error}
      skeleton={<SkeletonTable rows={7} cols={3} />}
      onRetry={() => void query.refetch()}
    >
      <div className="overflow-x-auto rounded-control border border-border">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Haftalık beslenme planı: gün, besinler ve otomatik hesaplanan kalori.
          </caption>
          <thead className="border-b border-border bg-canvas">
            <tr>
              <th scope="col" className="w-1/4 p-3 font-bold text-fg-muted">
                Gün
              </th>
              <th scope="col" className="p-3 font-bold text-fg-muted">
                Besinler (Besin:Gramaj)
              </th>
              <th scope="col" className="w-1/6 p-3 font-bold text-fg-muted">
                Otomatik Kalori
              </th>
            </tr>
          </thead>
          <tbody>
            {DAYS.map((day) => (
              <tr
                key={day}
                className="border-b border-border/50 transition-colors hover:bg-canvas/50"
              >
                <th scope="row" className="p-3 text-left font-bold text-fg">
                  {day}
                </th>
                <td className="p-2">
                  <label htmlFor={`nutrition-${day}`} className="sr-only">
                    {day} besinleri
                  </label>
                  {multiline ? (
                    <textarea
                      id={`nutrition-${day}`}
                      value={plan[day].items}
                      onChange={(e) => onChangeDay(day, e.target.value)}
                      placeholder="Yulaf:80, Tavuk Göğsü:200"
                      className="field-sizing-content min-h-11 w-full resize-none rounded-control border border-transparent bg-transparent p-2 text-base text-fg hover:border-border-control focus:border-accent"
                    />
                  ) : (
                    <input
                      id={`nutrition-${day}`}
                      value={plan[day].items}
                      onChange={(e) => onChangeDay(day, e.target.value)}
                      placeholder="Manuel de yazabilirsiniz..."
                      className="w-full rounded-control border border-transparent bg-transparent p-2 text-fg outline-hidden transition-all hover:border-border-control focus:border-accent"
                    />
                  )}
                </td>
                <td className="p-3 font-bold text-accent">
                  {plan[day].total} <span className="text-xs font-bold opacity-50">kcal</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </QueryState>
  )
}
