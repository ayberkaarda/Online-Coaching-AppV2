// Text helpers of the app. The ones the web app needs too live in the domain package.

import { daysBetween, formatNumber } from '@repo/domain'

export {
  dayNameOf,
  daysBetween,
  formatNumber,
  longDate,
  parseDay,
  relativeDay,
  shortDate,
} from '@repo/domain'

/** "57,5" or "57.5" -> 57.5. Empty or invalid text -> null, never 0. */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim()
  if (!/^\d*[.,]?\d*$/.test(trimmed) || !/\d/.test(trimmed)) return null
  const value = Number(trimmed.replace(',', '.'))
  return Number.isFinite(value) ? value : null
}

/** Weight change: "0,8 kg az", "1,2 kg fazla", "aynı". */
export function formatWeightChange(delta: number): string {
  const rounded = Math.round(delta * 10) / 10
  if (rounded === 0) return 'aynı'
  return `${formatNumber(Math.abs(rounded), 1)} kg ${rounded < 0 ? 'az' : 'fazla'}`
}

/** "14.05" */
export function clock(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}.${String(date.getMinutes()).padStart(2, '0')}`
}

/** Age of a waiting item: "şimdi", "25 dk", "3 sa", "4 gün". */
export function age(since: Date, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - since.getTime()) / 60_000)
  if (minutes < 1) return 'şimdi'
  if (minutes < 60) return `${minutes} dk`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} sa`
  return `${daysBetween(since, now)} gün`
}

/** Seconds -> "0.48", "1.05". */
export function countdown(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(safe / 60)}.${String(safe % 60).padStart(2, '0')}`
}
