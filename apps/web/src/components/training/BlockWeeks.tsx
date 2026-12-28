import type { JSX } from 'react'

import { cn } from '@/lib/utils'

export const MAX_BLOCK_WEEKS = 52

/** One mark per week; the light week is hollow. The text next to it says the same. */
export function BlockWeeks({
  weeks,
  deloadWeek,
}: {
  weeks: number
  deloadWeek: number | null
}): JSX.Element {
  return (
    <div aria-hidden="true" className="flex max-w-md gap-1">
      {Array.from({ length: Math.min(weeks, MAX_BLOCK_WEEKS) }, (_, index) => (
        <span
          key={index}
          className={cn(
            'h-2 max-w-8 min-w-0 flex-1 rounded-sm border border-accent',
            index + 1 !== deloadWeek && 'bg-accent'
          )}
        />
      ))}
    </div>
  )
}
