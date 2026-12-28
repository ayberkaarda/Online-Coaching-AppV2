'use client'

// Searchable exercise list for the plan editor. Dragging into a day is a shortcut; the "Ekle"
// button does the same for keyboard and touch.

import type { JSX } from 'react'
import { useMemo, useState } from 'react'

import { useExercises } from '@repo/api-client'
import type { DayName } from '@repo/types'

import { QueryState, field, fieldLabel } from '@/components/ui'
import { DAYS, cn } from '@/lib/utils'

/** The list is a picker, not a catalogue; searching narrows it down. */
const MAX_VISIBLE = 30

export interface ExerciseLibraryProps {
  initialDay: DayName
  onAdd: (day: DayName, exerciseName: string) => void
}

export function ExerciseLibrary({ initialDay, onAdd }: ExerciseLibraryProps): JSX.Element {
  const exercisesQuery = useExercises()
  const [search, setSearch] = useState('')
  const [day, setDay] = useState<DayName>(initialDay)
  const [draggingName, setDraggingName] = useState<string | null>(null)

  const matches = useMemo(() => {
    const exercises = exercisesQuery.data ?? []
    const query = search.trim().toLowerCase()
    if (!query) return exercises
    return exercises.filter((exercise) =>
      [exercise.name, exercise.body_part, exercise.target, exercise.equipment].some((value) =>
        value?.toLowerCase().includes(query)
      )
    )
  }, [exercisesQuery.data, search])
  const visible = matches.slice(0, MAX_VISIBLE)

  return (
    <section aria-labelledby="exercise-library" className="space-y-3">
      <h3 id="exercise-library" className="text-base font-bold text-fg">
        Egzersiz kütüphanesi
      </h3>
      <div>
        <label htmlFor="exercise-filter" className={fieldLabel}>
          Hareket ara
        </label>
        <input
          id="exercise-filter"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={field}
        />
      </div>
      <div>
        <label htmlFor="exercise-target-day" className={fieldLabel}>
          Eklenecek gün
        </label>
        <select
          id="exercise-target-day"
          value={day}
          onChange={(event) => setDay(event.target.value as DayName)}
          className={field}
        >
          {DAYS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      <p className="text-sm text-fg-muted" aria-live="polite">
        {matches.length > MAX_VISIBLE
          ? `${matches.length} sonuç, ilk ${MAX_VISIBLE} hareket gösteriliyor`
          : `${matches.length} sonuç`}
      </p>

      <QueryState
        isLoading={exercisesQuery.isLoading}
        isError={exercisesQuery.isError}
        error={exercisesQuery.error}
        isEmpty={visible.length === 0}
        emptyMessage="Bu aramaya uyan hareket yok."
        onRetry={() => void exercisesQuery.refetch()}
      >
        <ul className="max-h-[30rem] divide-y divide-border overflow-y-auto border-y border-border">
          {visible.map((exercise) => (
            <li
              key={exercise.id}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData('text/plain', exercise.name)
                setDraggingName(exercise.name)
              }}
              onDragEnd={() => setDraggingName(null)}
              className={cn(
                'flex cursor-grab items-center justify-between gap-2 py-1.5 active:cursor-grabbing',
                draggingName === exercise.name && 'opacity-50'
              )}
            >
              <div className="min-w-0">
                <p className="text-base leading-snug font-bold [overflow-wrap:anywhere] text-fg">
                  {exercise.name}
                </p>
                <p className="text-sm text-fg-muted">
                  {[exercise.target ?? exercise.body_part, exercise.equipment]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onAdd(day, exercise.name)}
                aria-label={`${exercise.name} hareketini ${day} gününe ekle`}
                className="min-h-11 shrink-0 rounded-control px-3 font-bold text-accent hover:bg-accent-soft"
              >
                Ekle
              </button>
            </li>
          ))}
        </ul>
      </QueryState>
    </section>
  )
}
