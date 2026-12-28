import { Check, CircleDashed } from 'lucide-react'
import type { JSX } from 'react'

import type { TopSet, WeekDay } from '@/lib/coach/week'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

const topSetText = (set: TopSet): string =>
  `${set.name} ${formatNumber(set.weightKg)}${set.reps ? ` × ${set.reps}` : ' kg'}`

function DayStatus({ day }: { day: WeekDay }): JSX.Element | null {
  const planned = day.plannedSets > 0 ? `${day.plannedSets} set` : 'Planlı'
  switch (day.status) {
    case 'done':
      return (
        <span className="inline-flex items-center gap-1.5 font-bold text-success">
          <Check aria-hidden="true" className="h-4 w-4 shrink-0" />
          {day.doneSets} set yapıldı
        </span>
      )
    case 'partial':
      return (
        <span className="inline-flex items-center gap-1.5 font-bold text-fg">
          <CircleDashed aria-hidden="true" className="h-4 w-4 shrink-0" />
          {day.doneSets} / {day.plannedSets} set
        </span>
      )
    case 'missed':
      return <span className="text-fg">Yapılmadı</span>
    case 'today':
      return <span className="text-fg">{planned}, başlamadı</span>
    case 'planned':
      return <span className="text-fg-muted">{planned}</span>
    case 'rest':
      return null
  }
}

/** This week, day by day: what was planned, what was done and the heaviest set. */
export function WeekTable({ days }: { days: readonly WeekDay[] }): JSX.Element {
  return (
    // On phones a row is two lines: day and session, then status and the heaviest set.
    <table className="w-full text-left text-base max-sm:block">
      <caption className="sr-only">Bu haftanın antrenmanları</caption>
      <thead className="text-sm text-fg-muted max-sm:sr-only">
        <tr>
          <th scope="col" className="w-[21%] py-2 pr-4 pl-3 font-normal">
            Gün
          </th>
          <th scope="col" className="py-2 pr-4 font-normal">
            Seans
          </th>
          <th scope="col" className="w-[24%] py-2 pr-4 font-normal">
            Durum
          </th>
          <th scope="col" className="w-[26%] py-2 pr-3 text-right font-normal">
            En ağır set
          </th>
        </tr>
      </thead>
      <tbody className="max-sm:block">
        {days.map((day) => (
          <tr
            key={day.day}
            className={cn(
              'max-sm:grid max-sm:grid-cols-[6.5rem_1fr] max-sm:gap-x-3 max-sm:border-b max-sm:border-border max-sm:px-3 max-sm:py-2.5',
              day.isToday && 'bg-accent-soft'
            )}
          >
            <th
              scope="row"
              className={cn(
                'align-baseline text-fg sm:rounded-l-control sm:py-2.5 sm:pr-4 sm:pl-3',
                day.isToday ? 'font-bold' : 'font-normal'
              )}
            >
              {day.isToday ? `${day.day}, bugün` : day.day}
            </th>
            <td
              className={cn(
                'align-baseline [overflow-wrap:anywhere] sm:py-2.5 sm:pr-4',
                day.session ? 'text-fg' : 'text-fg-muted'
              )}
            >
              {day.session ?? 'Dinlenme'}
            </td>
            <td className="align-baseline max-sm:col-start-2 sm:py-2.5 sm:pr-4">
              <DayStatus day={day} />
            </td>
            <td className="align-baseline text-fg max-sm:col-start-2 max-sm:empty:hidden sm:rounded-r-control sm:py-2.5 sm:pr-3 sm:text-right">
              {day.topSet ? topSetText(day.topSet) : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
