'use client'

import { useMemo } from 'react'
import { toast } from 'sonner'

import { useFoods, useNutritionPlan } from '@repo/api-client'
import type { DayName, FoodItem, NutritionPlan } from '@repo/types'

import { useServerDraft } from '@/lib/drafts'
import { emptyNutritionPlan, sumPlanCalories } from '@/lib/nutrition-plan'

export interface DietDraft {
  plan: NutritionPlan
  foods: readonly FoodItem[]
  /** The client's plan is known. Before that an empty table means nothing and must not be saved. */
  isReady: boolean
  isDirty: boolean
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }
  replace: (plan: NutritionPlan) => void
  setDay: (day: DayName, items: string) => void
  addFood: (day: DayName, entry: string) => void
  discard: () => void
  /** Sends the week on screen; the edits are dropped once it is saved. */
  save: (run: (plan: NutritionPlan) => Promise<unknown>) => Promise<boolean>
}

const isSameDay = (a: NutritionPlan[DayName], b: NutritionPlan[DayName]): boolean =>
  a.items.trim() === b.items.trim()

/** The week's meals being edited. Works like `usePlanDraft`. */
export function useDietDraft(
  clientId: string | undefined,
  { keep = false }: { keep?: boolean } = {}
): DietDraft {
  const foodsQuery = useFoods()
  const planQuery = useNutritionPlan(clientId)
  const foods = useMemo(() => foodsQuery.data ?? [], [foodsQuery.data])
  const draft = useServerDraft<NutritionPlan>({
    key: `nutrition:${clientId ?? ''}`,
    saved: clientId ? planQuery.data : undefined,
    refetch: planQuery.refetch,
    isSame: isSameDay,
    keep,
  })

  function changeDay(day: DayName, edit: (items: string) => string): void {
    const isChanged = draft.change((plan) => {
      const items = edit(plan[day].items)
      return { [day]: { items, total: sumPlanCalories(foods, items) } }
    })
    if (!isChanged) toast.error('Beslenme planı henüz yüklenmedi. Birazdan yeniden dene.')
  }

  return {
    plan: draft.value ?? emptyNutritionPlan(),
    foods,
    isReady: draft.value !== undefined,
    isDirty: draft.isDirty,
    query: {
      isLoading: planQuery.isLoading || foodsQuery.isLoading,
      // A plan that is on screen stays there when a later refresh fails.
      isError: planQuery.isError && !planQuery.data,
      error: planQuery.error,
      refetch: planQuery.refetch,
    },
    replace: (plan) => draft.replace(plan),
    setDay: (day, items) => changeDay(day, () => items),
    addFood: (day, entry) =>
      changeDay(day, (current) => {
        // A day written with meal labels gets a new line; a one-line day keeps its commas.
        const separator = current.includes('\n') ? '\n' : ', '
        return current ? `${current}${separator}${entry}` : entry
      }),
    discard: draft.discard,
    save: draft.save,
  }
}
