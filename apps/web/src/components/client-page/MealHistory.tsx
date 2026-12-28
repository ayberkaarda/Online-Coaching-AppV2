import type { JSX } from 'react'
import { useState } from 'react'

import type { NutritionLog } from '@repo/api-client'

import { buttonOutline } from '@/components/ui'
import { formatDayMonth, formatInteger } from '@/lib/format'

const DAYS = 7

/** "18 g protein, 62 g karbonhidrat" with only what the client filled in. */
function describeMacros(log: NutritionLog): string {
  const parts: [number | null, string][] = [
    [log.protein_g, 'protein'],
    [log.carb_g, 'karbonhidrat'],
    [log.fat_g, 'yağ'],
  ]
  return parts
    .flatMap(([grams, name]) => (grams === null ? [] : [`${formatInteger(grams)} g ${name}`]))
    .join(', ')
}

/** Meals under their day, with the calories of the day. `logs` comes newest first. */
export function MealHistory({
  logs,
  now,
}: {
  logs: readonly NutritionLog[]
  now: Date
}): JSX.Element {
  const [visibleDays, setVisibleDays] = useState(DAYS)
  const days = [...new Set(logs.map((log) => log.log_date))]

  if (days.length === 0) {
    return <p className="py-4 text-base text-fg">Henüz öğün kaydı yok.</p>
  }

  return (
    <div className="max-w-3xl space-y-3">
      <ul className="divide-y divide-border border-y border-border">
        {days.slice(0, visibleDays).map((day) => {
          const meals = logs.filter((log) => log.log_date === day)
          const kcal = meals.reduce((sum, meal) => sum + (meal.kcal ?? 0), 0)
          return (
            <li key={day} className="py-4">
              <h3 className="flex items-baseline justify-between gap-4 text-base font-bold text-fg">
                {formatDayMonth(day, now)}
                <span className="font-mono whitespace-nowrap">{formatInteger(kcal)} kcal</span>
              </h3>
              <ul className="mt-1">
                {meals.map((meal) => (
                  <li key={meal.id} className="flex justify-between gap-4 py-1">
                    <span className="min-w-0">
                      <span className="block text-base [overflow-wrap:anywhere] text-fg">
                        {meal.description}
                      </span>
                      <span className="block text-sm text-fg-muted">{describeMacros(meal)}</span>
                    </span>
                    {meal.kcal === null ? null : (
                      <span className="shrink-0 font-mono text-base whitespace-nowrap text-fg">
                        {formatInteger(meal.kcal)}
                        <span className="sr-only"> kcal</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
      {days.length > visibleDays ? (
        <button
          type="button"
          onClick={() => setVisibleDays((count) => count + DAYS)}
          className={buttonOutline}
        >
          Daha eskileri göster
        </button>
      ) : null}
    </div>
  )
}
