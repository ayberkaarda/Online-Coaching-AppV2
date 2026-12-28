'use client'

import { useState } from 'react'

import { useWorkoutPlan } from '@repo/api-client'
import { DAY_NAMES, type DayName, type WorkoutPlan } from '@repo/types'

import { emptyWorkoutPlan, withDay } from '@/lib/workout-plan'

export interface PlanDraft {
  query: ReturnType<typeof useWorkoutPlan>
  plan: WorkoutPlan
  /** The draft differs from what the client has now. */
  isDirty: boolean
  replace: (plan: WorkoutPlan) => void
  setDay: (day: DayName, text: string) => void
  addExercise: (day: DayName, exerciseName: string) => void
}

/** The week plan being edited, loaded once per client and never overwritten by a refetch. */
export function usePlanDraft(clientId: string | undefined): PlanDraft {
  const planQuery = useWorkoutPlan(clientId)
  const [workoutData, setWorkoutData] = useState<WorkoutPlan>(() => emptyWorkoutPlan())

  // State is set during render when the key changes, not in an effect. The key holds the client
  // and whether the plan has arrived; it stays the same on a background refetch, so typed text
  // is never overwritten.
  const planKey = clientId ? `${clientId}:${planQuery.isFetched ? '1' : '0'}` : 'none'
  const [loadedPlanKey, setLoadedPlanKey] = useState(planKey)
  if (planKey !== loadedPlanKey) {
    setLoadedPlanKey(planKey)
    setWorkoutData(
      clientId && planQuery.isFetched ? (planQuery.data ?? emptyWorkoutPlan()) : emptyWorkoutPlan()
    )
  }

  const saved = planQuery.data ?? emptyWorkoutPlan()

  return {
    query: planQuery,
    plan: workoutData,
    isDirty:
      planQuery.isFetched && DAY_NAMES.some((day) => workoutData[day].trim() !== saved[day].trim()),
    replace: setWorkoutData,
    setDay: (day, text) => setWorkoutData((prev) => withDay(prev, day, text)),
    addExercise: (day, exerciseName) =>
      setWorkoutData((prev) => {
        const line = `${exerciseName} - 3x10`
        return withDay(prev, day, prev[day].trim() === '' ? line : `${prev[day]}\n${line}`)
      }),
  }
}
