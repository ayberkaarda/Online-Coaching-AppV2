'use client'

import { toast } from 'sonner'

import { useWorkoutPlan } from '@repo/api-client'
import type { DayName, WorkoutPlan } from '@repo/types'

import { useServerDraft } from '@/lib/drafts'
import { emptyWorkoutPlan } from '@/lib/workout-plan'

export interface PlanDraft {
  query: {
    isLoading: boolean
    isFetching: boolean
    isError: boolean
    error: unknown
    refetch: () => unknown
  }
  plan: WorkoutPlan
  /** The client's plan is known. Before that an empty table means nothing and must not be saved. */
  isReady: boolean
  /** The draft differs from what the client has now. */
  isDirty: boolean
  /** The user changed a day, on top of the saved plan or of an opened program. */
  isEdited: boolean
  /** Id of the program that was opened in the editor. */
  source: string | null
  replace: (plan: WorkoutPlan) => void
  /** Shows a program that waits for approval, without counting it as an edit. */
  open: (plan: WorkoutPlan, approvalId: string) => void
  setDay: (day: DayName, text: string) => void
  addExercise: (day: DayName, exerciseName: string) => void
  discard: () => void
  /** Sends the week on screen; the edits are dropped once it is saved. */
  save: (run: (plan: WorkoutPlan) => Promise<unknown>) => Promise<boolean>
}

const isSameDay = (a: string, b: string): boolean => a.trim() === b.trim()

/** The week plan being edited: what the client has now, with the days that were changed on top. */
export function usePlanDraft(
  clientId: string | undefined,
  { keep = false }: { keep?: boolean } = {}
): PlanDraft {
  const query = useWorkoutPlan(clientId)
  const draft = useServerDraft<WorkoutPlan>({
    key: `workout:${clientId ?? ''}`,
    saved: clientId ? query.data : undefined,
    refetch: query.refetch,
    isSame: isSameDay,
    keep,
  })

  function change(patch: (plan: WorkoutPlan) => Partial<WorkoutPlan>): void {
    if (!draft.change(patch)) toast.error('Program henüz yüklenmedi. Birazdan yeniden dene.')
  }

  return {
    query: {
      isLoading: query.isLoading,
      isFetching: query.isFetching,
      // A plan that is on screen stays there when a later refresh fails.
      isError: query.isError && !query.data,
      error: query.error,
      refetch: query.refetch,
    },
    plan: draft.value ?? emptyWorkoutPlan(),
    isReady: draft.value !== undefined,
    isDirty: draft.isDirty,
    isEdited: draft.isEdited,
    source: draft.source,
    replace: draft.replace,
    open: draft.open,
    setDay: (day, text) => change(() => ({ [day]: text })),
    addExercise: (day, exerciseName) =>
      change((plan) => {
        const line = `${exerciseName} - 3x10`
        const current = plan[day]
        return { [day]: current.trim() === '' ? line : `${current}\n${line}` }
      }),
    discard: draft.discard,
    save: draft.save,
  }
}
