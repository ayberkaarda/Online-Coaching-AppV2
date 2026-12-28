import type { JSX } from 'react'

import { totalPlannedSets, type SessionExercise } from '@repo/api-client'
import { targetText } from '@repo/domain'

const VISIBLE_EXERCISES = 6

export interface WorkoutBlockProps {
  exercises: readonly SessionExercise[]
  onStart: () => void
}

/** Today's session: the one brand-coloured block of the page, with its only large button. */
export function WorkoutBlock({ exercises, onStart }: WorkoutBlockProps): JSX.Element {
  // One line is always worth showing instead of "1 more".
  const hidden =
    exercises.length > VISIBLE_EXERCISES ? exercises.length - (VISIBLE_EXERCISES - 1) : 0
  const visible = hidden > 0 ? exercises.slice(0, VISIBLE_EXERCISES - 1) : exercises

  return (
    <section
      aria-labelledby="today-workout-title"
      className="-mx-5 bg-brand px-5 py-6 text-brand-fg md:mx-0 md:rounded-panel md:p-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="today-workout-title" className="text-20 font-bold md:text-25">
          Bugünkü antrenman
        </h2>
        <p className="font-mono text-base font-bold">{totalPlannedSets([...exercises])} set</p>
      </div>
      <ul className="mt-4 space-y-1.5 text-base md:mt-5 md:space-y-2">
        {visible.map((exercise, index) => {
          const weight = targetText({
            target_reps: exercise.reps,
            target_weight_kg: exercise.weightKg,
            target_percent_1rm: null,
            target_rpe: null,
          })
          return (
            <li
              key={exercise.planExerciseId ?? index}
              className="flex items-baseline justify-between gap-4"
            >
              <span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{exercise.name}</span>
              <span className="shrink-0 font-mono">
                <span aria-hidden="true">
                  {`${exercise.sets} × ${exercise.reps}${weight ? `, ${weight}` : ''}`}
                </span>
                <span className="sr-only">
                  {`${exercise.sets} set, ${exercise.reps} tekrar${weight ? `, ${weight}` : ''}`}
                </span>
              </span>
            </li>
          )
        })}
        {hidden > 0 ? <li>{`ve ${hidden} hareket daha`}</li> : null}
      </ul>
      <button
        type="button"
        onClick={onStart}
        className="mt-6 min-h-14 w-full rounded-control bg-brand-fg px-6 text-20 leading-tight font-bold text-brand transition-transform duration-fast hover:bg-brand-fg/90 focus-visible:outline-brand-fg active:scale-[0.97] md:mt-8 md:w-auto md:min-w-72"
      >
        Antrenmana başla
      </button>
    </section>
  )
}
