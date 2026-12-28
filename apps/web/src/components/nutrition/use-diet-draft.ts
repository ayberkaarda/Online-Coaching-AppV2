'use client'

import { useMemo, useState } from 'react'

import { useFoods, useNutritionPlan } from '@repo/api-client'
import { DAY_NAMES, type DayName, type FoodItem, type NutritionPlan } from '@repo/types'

import { emptyNutritionPlan, sumPlanCalories, withNutritionDay } from '@/lib/nutrition-plan'

export interface DietDraft {
  plan: NutritionPlan
  foods: readonly FoodItem[]
  isDirty: boolean
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }
  replace: (plan: NutritionPlan) => void
  setDay: (day: DayName, items: string) => void
  addFood: (day: DayName, entry: string) => void
}

/** The week's meals being edited, loaded once per client and never overwritten by a refetch. */
export function useDietDraft(clientId: string | undefined): DietDraft {
  const foodsQuery = useFoods()
  const planQuery = useNutritionPlan(clientId)
  const foods = useMemo(() => foodsQuery.data ?? [], [foodsQuery.data])
  const [plan, setPlan] = useState<NutritionPlan>(() => emptyNutritionPlan())

  // Same rule as `usePlanDraft`: the key changes when the client changes or the plan arrives.
  const planKey = clientId ? `${clientId}:${planQuery.isFetched ? '1' : '0'}` : 'none'
  const [loadedPlanKey, setLoadedPlanKey] = useState(planKey)
  if (planKey !== loadedPlanKey) {
    setLoadedPlanKey(planKey)
    setPlan(
      clientId && planQuery.isFetched
        ? (planQuery.data ?? emptyNutritionPlan())
        : emptyNutritionPlan()
    )
  }

  const saved = planQuery.data
  const setDay = (day: DayName, items: string): void =>
    setPlan((prev) => withNutritionDay(prev, day, items, sumPlanCalories(foods, items)))

  return {
    plan,
    foods,
    isDirty:
      planQuery.isFetched &&
      DAY_NAMES.some((day) => plan[day].items.trim() !== (saved?.[day].items ?? '').trim()),
    query: {
      isLoading: planQuery.isLoading || foodsQuery.isLoading,
      isError: planQuery.isError,
      error: planQuery.error,
      refetch: planQuery.refetch,
    },
    replace: setPlan,
    setDay,
    addFood: (day, entry) => {
      const current = plan[day].items
      // A day written with meal labels gets a new line; a one-line day keeps its commas.
      const separator = current.includes('\n') ? '\n' : ', '
      setDay(day, current ? `${current}${separator}${entry}` : entry)
    },
  }
}
