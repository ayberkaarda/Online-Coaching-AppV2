// What is due today, built only from data the client or the coach entered. Both apps show this
// list, so it cannot differ between phone and web. A value that is `undefined` is still loading
// (or failed) and adds no task: the list never claims something is missing before it knows.

import { daysBetween, formatNumber, parseDay, relativeDay } from './calendar'

type Macro = 'kcal' | 'protein_g' | 'carb_g' | 'fat_g'

/** A form check is due a week after the last one. */
export const FORM_CHECK_INTERVAL_DAYS = 7
/** The day's food is "in" at 90% of the target; nobody lands on the exact number. */
const FOOD_DONE_RATIO = 0.9

export type TodayTaskId = 'meal' | 'message' | 'form' | 'weight'

export interface TodayTask {
  id: TodayTaskId
  done: boolean
  title: string
  detail?: string
  progress?: { value: number; max: number }
}

export interface TodayInput {
  now: Date
  /** `null` when the coach set no targets. */
  targets?: Readonly<Record<Macro, number | null>> | null
  totals?: Readonly<Record<Macro, number>>
  unread?: { count: number; text: string | null }
  /** `null` when there is no form yet. */
  lastForm?: { createdAt: string; status: string } | null
  /** `null` when there is no weight in the range. */
  lastWeight?: { date: string; value: number } | null
}

const MACROS = [
  { key: 'kcal', unit: 'kcal' },
  { key: 'protein_g', unit: 'g protein' },
  { key: 'carb_g', unit: 'g karbonhidrat' },
  { key: 'fat_g', unit: 'g yağ' },
] as const

function mealTask(
  targets: Readonly<Record<Macro, number | null>> | null | undefined,
  totals: Readonly<Record<Macro, number>> | undefined
): TodayTask | null {
  if (!targets || !totals) return null
  // A missing target means "not set"; zero is not something to reach either.
  const set = MACROS.flatMap(({ key, unit }) => {
    const max = targets[key] ?? 0
    return max > 0 ? [{ unit, max, value: totals[key] }] : []
  })
  const main = set[0]
  if (!main) return null
  const { max, value } = main
  if (value >= max * FOOD_DONE_RATIO) {
    return {
      id: 'meal',
      done: true,
      title: `Öğünler girildi, ${formatNumber(value, 0)} ${main.unit}`,
    }
  }
  const left = set
    .slice(0, 2)
    .map((macro) => ({ amount: Math.max(0, macro.max - macro.value), unit: macro.unit }))
    .filter((item) => item.amount > 0)
    .map((item) => `${formatNumber(item.amount, 0)} ${item.unit}`)
  return {
    id: 'meal',
    done: false,
    title: 'Öğünlerini gir',
    detail: `${left.join(' ve ')} kaldı`,
    progress: { value, max },
  }
}

function messageTask(unread: TodayInput['unread']): TodayTask | null {
  if (!unread || unread.count === 0) return null
  return {
    id: 'message',
    done: false,
    title: unread.count === 1 ? 'Koçundan mesaj var' : `Koçundan ${unread.count} mesaj var`,
    detail: unread.text ?? undefined,
  }
}

function formTask(lastForm: TodayInput['lastForm'], now: Date): TodayTask | null {
  if (lastForm === undefined) return null
  if (lastForm === null) {
    return {
      id: 'form',
      done: false,
      title: 'İlk formunu gönder',
      detail: 'Önden bir fotoğraf ve kilon yeterli',
    }
  }
  const days = daysBetween(new Date(lastForm.createdAt), now)
  if (days >= FORM_CHECK_INTERVAL_DAYS) {
    return { id: 'form', done: false, title: 'Form gönder', detail: `Son form ${days} gün önce` }
  }
  if (lastForm.status === 'pending') {
    return { id: 'form', done: true, title: 'Form gönderildi, koçun bakacak' }
  }
  return null
}

function weightTask(lastWeight: TodayInput['lastWeight'], now: Date): TodayTask | null {
  if (lastWeight === undefined) return null
  if (lastWeight === null) {
    return { id: 'weight', done: false, title: 'Kilonu gir', detail: 'Bu ay ölçüm yok' }
  }
  const text = `${formatNumber(lastWeight.value, 1)} kg`
  const date = parseDay(lastWeight.date)
  if (daysBetween(date, now) <= 0) {
    return { id: 'weight', done: true, title: `Kilo girildi, ${text}` }
  }
  return {
    id: 'weight',
    done: false,
    title: 'Kilonu gir',
    detail: `Son ölçüm ${text}, ${relativeDay(date, now).toLocaleLowerCase('tr-TR')}`,
  }
}

/** Open tasks first, finished ones after them. */
export function buildTodayTasks(input: TodayInput): TodayTask[] {
  const tasks = [
    mealTask(input.targets, input.totals),
    messageTask(input.unread),
    formTask(input.lastForm, input.now),
    weightTask(input.lastWeight, input.now),
  ].filter((task): task is TodayTask => task !== null)
  return [...tasks.filter((task) => !task.done), ...tasks.filter((task) => task.done)]
}

export function todayTitle(openCount: number, hasAnything: boolean): string {
  if (openCount > 0) return `Bugün ${openCount} işin var`
  return hasAnything ? 'Bugün işin kalmadı' : 'Bugün işin yok'
}

export interface WeekDay {
  label: string
  state: 'done' | 'today' | 'missed' | 'ahead'
  /** Today can be both: `state` stays `done`, this keeps the marker. */
  isToday: boolean
}

const DAY_LABELS = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'] as const

/** Monday to Sunday of this week; a day is done when anything was logged on it. */
export function buildWeek(loggedAt: readonly Date[], now: Date): WeekDay[] {
  const todayIndex = (now.getDay() + 6) % 7
  const done = new Set(
    loggedAt
      .map((date) => todayIndex - daysBetween(date, now))
      .filter((index) => index >= 0 && index <= todayIndex)
  )
  return DAY_LABELS.map((label, index) => ({
    label,
    isToday: index === todayIndex,
    state: done.has(index)
      ? 'done'
      : index === todayIndex
        ? 'today'
        : index < todayIndex
          ? 'missed'
          : 'ahead',
  }))
}
