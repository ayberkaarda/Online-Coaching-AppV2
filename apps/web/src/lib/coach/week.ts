// Pure summaries for the coach: this week against the plan, and nutrition per day.
// Missing data stays missing; nothing is filled in or estimated.

import { toLocalIsoDate } from '@repo/api-client/date'
import type { NutritionLog } from '@repo/api-client/hooks/useNutritionLogs'
import { addDaysIso } from '@repo/api-client/hooks/useProgressEntries'
import type { PlanExerciseRow } from '@repo/api-client/hooks/useWorkoutSession'
import { DAY_NAMES, type DailyLog, type DayName, type WorkoutLog } from '@repo/types'

export interface TopSet {
  name: string
  weightKg: number
  reps: number | null
}

export type DayStatus = 'done' | 'partial' | 'missed' | 'today' | 'planned' | 'rest'

export interface WeekDay {
  day: DayName
  date: string
  isToday: boolean
  /** "Squat, Leg Press ve 2 hareket", the free text of the day, or null on a rest day. */
  session: string | null
  plannedSets: number
  doneSets: number
  topSet: TopSet | null
  status: DayStatus
}

/** Heaviest logged set of a list. Bodyweight sets have no weight and are left out. */
export function findTopSet(logs: readonly WorkoutLog[]): TopSet | null {
  let top: TopSet | null = null
  for (const log of logs) {
    if (!log.weight_kg) continue
    if (!top || log.weight_kg > top.weightKg) {
      top = { name: log.exercise_name, weightKg: log.weight_kg, reps: log.reps }
    }
  }
  return top
}

const isRestText = (text: string): boolean =>
  text.trim() === '' || text.toLocaleLowerCase('tr-TR').includes('dinlenme')

function describeSession(rows: readonly PlanExerciseRow[]): string | null {
  const names = rows.map((row) => row.name?.trim()).filter((name): name is string => Boolean(name))
  if (names.length > 0) {
    const shown = names.slice(0, 2).join(', ')
    return names.length > 2 ? `${shown} ve ${names.length - 2} hareket` : shown
  }
  const text = rows
    .map((row) => row.raw_line.trim())
    .filter((line) => line !== '')
    .join(', ')
  return isRestText(text) ? null : text
}

/** Monday of the week that holds `today`. */
export function weekStart(today: string): string {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay()
  return addDaysIso(today, -((weekday + 6) % 7))
}

export function buildWeek(
  plan: readonly PlanExerciseRow[],
  logs: readonly WorkoutLog[],
  today: string
): WeekDay[] {
  const monday = weekStart(today)
  return DAY_NAMES.map((day, index) => {
    const date = addDaysIso(monday, index)
    const rows = plan
      .filter((row) => row.day === day)
      .slice()
      .sort((a, b) => a.position - b.position)
    const dayLogs = logs.filter((log) => toLocalIsoDate(new Date(log.created_at)) === date)
    const session = describeSession(rows)
    const plannedSets = rows.reduce((sum, row) => sum + (row.target_sets ?? 0), 0)
    const doneSets = dayLogs.length

    let status: DayStatus
    if (doneSets > 0) status = plannedSets > 0 && doneSets < plannedSets ? 'partial' : 'done'
    else if (!session) status = 'rest'
    else if (date === today) status = 'today'
    else status = date < today ? 'missed' : 'planned'

    return {
      day,
      date,
      isToday: date === today,
      session,
      plannedSets,
      doneSets,
      topSet: findTopSet(dayLogs),
      status,
    }
  })
}

/** Days with at least one logged set in the last `days` days, against the planned days. */
export function trainingDays(
  plan: readonly PlanExerciseRow[],
  logs: readonly WorkoutLog[],
  today: string,
  days = 7
): { done: number; planned: number } {
  const from = addDaysIso(today, -(days - 1))
  const done = new Set(
    logs
      .map((log) => toLocalIsoDate(new Date(log.created_at)))
      .filter((date) => date >= from && date <= today)
  ).size
  const planned = DAY_NAMES.filter(
    (day) => describeSession(plan.filter((row) => row.day === day)) !== null
  ).length
  return { done, planned }
}

export interface NutritionDay {
  date: string
  /** null when the client logged nothing that day. */
  kcal: number | null
  protein: number | null
  carb: number | null
  fat: number | null
}

/**
 * One entry per day, oldest first. Meals win; a day without meals falls back to the macros of
 * the daily report, with the calories worked out from them (4/4/9).
 */
export function buildNutritionDays(
  meals: readonly NutritionLog[],
  reports: readonly DailyLog[],
  today: string,
  days = 7
): NutritionDay[] {
  return Array.from({ length: days }, (_, index) => {
    const date = addDaysIso(today, index - (days - 1))
    const dayMeals = meals.filter((meal) => meal.log_date === date)
    if (dayMeals.length > 0) {
      const sum = (key: 'kcal' | 'protein_g' | 'carb_g' | 'fat_g'): number =>
        dayMeals.reduce((total, meal) => total + (meal[key] ?? 0), 0)
      return {
        date,
        kcal: sum('kcal'),
        protein: sum('protein_g'),
        carb: sum('carb_g'),
        fat: sum('fat_g'),
      }
    }
    const macros = reports.find((report) => report.log_date === date)?.macros
    if (macros && macros.protein + macros.carb + macros.fat > 0) {
      return {
        date,
        kcal: macros.protein * 4 + macros.carb * 4 + macros.fat * 9,
        protein: macros.protein,
        carb: macros.carb,
        fat: macros.fat,
      }
    }
    return { date, kcal: null, protein: null, carb: null, fat: null }
  })
}

/** Average over the days that have a value; null when there is none. */
export function averageOf(
  days: readonly NutritionDay[],
  key: 'kcal' | 'protein' | 'carb' | 'fat'
): number | null {
  const values = days.map((day) => day[key]).filter((value): value is number => value !== null)
  return values.length === 0
    ? null
    : values.reduce((total, value) => total + value, 0) / values.length
}
