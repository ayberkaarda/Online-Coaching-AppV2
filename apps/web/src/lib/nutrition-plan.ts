// Helpers around the seven-day nutrition plan text that both roles edit.

import { DAY_NAMES, type DayName, type FoodItem, type NutritionPlan } from '@repo/types'

export function emptyNutritionPlan(): NutritionPlan {
  const plan = {} as NutritionPlan
  for (const day of DAY_NAMES) plan[day] = { items: '', total: 0 }
  return plan
}

/** A copy of the plan with one day replaced. */
export function withNutritionDay(
  plan: NutritionPlan,
  day: DayName,
  items: string,
  total: number
): NutritionPlan {
  const next: NutritionPlan = { ...plan }
  next[day] = { items, total }
  return next
}

function caloriesOf(foods: readonly FoodItem[], foodName: string, grams: number): number {
  const food = foods.find((f) => f.name.toLowerCase() === foodName.toLowerCase().trim())
  if (!food) return 0
  return Math.round((food.calories_per_100g * grams) / 100)
}

/**
 * Total calories of one day. Two notations are read:
 *
 *   1. One line, separated by commas:   "Yulaf:80, Tavuk Göğsü:200"
 *   2. Meal labels over several lines:  "Kahvaltı: Yumurta:150 (3 Adet), Yulaf:80"
 *
 * A token is always `food:grams`, so its last two parts are read and a meal label in front of
 * it does no harm. The generator's "Toplam: ..." line is skipped.
 */
export function sumPlanCalories(foods: readonly FoodItem[], itemsString: string): number {
  let total = 0
  for (const item of itemsString.split(/[,\n]/)) {
    if (item.trimStart().startsWith('Toplam:')) continue

    const parts = item.split(':')
    if (parts.length < 2) continue
    const name = parts[parts.length - 2]
    const grams = parts[parts.length - 1]
    if (name === undefined || grams === undefined) continue
    total += caloriesOf(foods, name, Number.parseInt(grams, 10) || 0)
  }
  return total
}
