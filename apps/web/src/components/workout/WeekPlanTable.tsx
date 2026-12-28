'use client'

import type { DragEvent, JSX } from 'react'
import { useState } from 'react'

import type { DayName, WorkoutPlan } from '@repo/types'

import { QueryState, SkeletonTable } from '@/components/ui'
import { DAYS, cn } from '@/lib/utils'

export interface WeekPlanTableProps {
  plan: WorkoutPlan
  onChangeDay: (day: DayName, text: string) => void
  /** Given when exercises can be dragged into a day. */
  onDropExercise?: (day: DayName, exerciseName: string) => void
  disabled?: boolean
  placeholder?: string
  /** Rows as tall as their text instead of a fixed large box. */
  compact?: boolean
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }
}

/** Seven free-text days. The first column names the day for screen readers as well. */
export function WeekPlanTable({
  plan,
  onChangeDay,
  onDropExercise,
  disabled = false,
  placeholder = '',
  compact = false,
  query,
}: WeekPlanTableProps): JSX.Element {
  const [dragOverDay, setDragOverDay] = useState<DayName | null>(null)

  function handleDrop(event: DragEvent<HTMLTextAreaElement>, day: DayName): void {
    if (!onDropExercise) return
    event.preventDefault()
    setDragOverDay(null)
    const exerciseName = event.dataTransfer.getData('text/plain')
    if (exerciseName) onDropExercise(day, exerciseName)
  }

  return (
    <QueryState
      isLoading={query.isLoading}
      isError={query.isError}
      error={query.error}
      skeleton={<SkeletonTable rows={7} cols={2} />}
      onRetry={() => void query.refetch()}
    >
      <table className="w-full text-left text-sm">
        <caption className="sr-only">
          Haftalık antrenman planı: gün ve o güne ait hareketler.
        </caption>
        <thead className={cn('border-b border-border', !compact && 'bg-surface')}>
          <tr>
            <th scope="col" className={compact ? 'w-28 py-2 pr-3' : 'p-3'}>
              Gün
            </th>
            <th scope="col" className="p-3">
              Hareketler (Set x Tekrar)
            </th>
          </tr>
        </thead>
        <tbody>
          {DAYS.map((day) => (
            <tr key={day} className="border-b border-border">
              <th
                scope="row"
                className={cn(
                  'text-left font-semibold text-fg',
                  compact ? 'py-4 pr-3 align-top text-base' : 'p-3'
                )}
              >
                {day}
              </th>
              <td className="p-2">
                <label htmlFor={`workout-${day}`} className="sr-only">
                  {day} antrenman içeriği
                </label>
                <textarea
                  id={`workout-${day}`}
                  disabled={disabled}
                  value={plan[day]}
                  onChange={(e) => onChangeDay(day, e.target.value)}
                  onDragOver={(event) => {
                    if (!onDropExercise) return
                    event.preventDefault()
                    setDragOverDay(day)
                  }}
                  onDragLeave={() => setDragOverDay(null)}
                  onDrop={(e) => handleDrop(e, day)}
                  placeholder={placeholder}
                  className={cn(
                    'w-full rounded-control border bg-transparent p-2 text-fg',
                    compact
                      ? 'field-sizing-content min-h-11 resize-none text-base'
                      : 'min-h-[120px]',
                    dragOverDay === day
                      ? 'border-accent bg-accent/5 ring-2 ring-accent/50'
                      : 'border-transparent hover:border-border focus:border-accent'
                  )}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </QueryState>
  )
}
