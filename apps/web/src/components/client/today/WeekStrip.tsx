import type { JSX } from 'react'

import type { WeekDay } from '@repo/domain'

import { formatInteger } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Monday to Sunday; a square is filled when something was logged on that day. */
export function WeekStrip({
  week,
  streak,
}: {
  week: readonly WeekDay[]
  /** Consecutive days with a form check, as the server counts them. */
  streak: number
}): JSX.Element {
  const count = week.filter((day) => day.state === 'done').length
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 md:justify-end">
      <p className="text-sm text-fg-muted">
        <span className="block font-bold text-fg">
          Bu hafta {count} gün<span className="sr-only"> kayıt girdin</span>
        </span>
        {streak > 0 ? `Form serisi ${formatInteger(streak)} gün` : null}
      </p>
      <ul aria-hidden="true" className="flex gap-1">
        {week.map((day) => (
          <li
            key={day.label}
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-sm text-xs font-bold',
              day.state === 'done'
                ? 'bg-success text-accent-fg'
                : 'bg-surface-sunken text-fg-muted',
              day.isToday && 'outline-2 outline-offset-1 outline-accent',
              day.isToday && day.state !== 'done' && 'text-accent'
            )}
          >
            {day.label}
          </li>
        ))}
      </ul>
    </div>
  )
}
