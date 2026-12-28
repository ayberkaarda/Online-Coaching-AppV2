// Turkish number, weight and date text for both roles. Raw numbers never reach the UI.

import { toLocalIsoDate } from '@repo/api-client/date'

// Two digits: small plates make weights like 61,25 kg.
const decimal = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })
const integer = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 })

/** 91.5 -> "91,5" */
export const formatNumber = (value: number): string => decimal.format(value)
/** 1780.4 -> "1.780" */
export const formatInteger = (value: number): string => integer.format(value)
/** Reads "82,5" and "82.5". Empty text is `null` (not filled in), anything else `undefined`. */
export function parseDecimal(raw: string): number | null | undefined {
  const text = raw.trim().replace(',', '.')
  if (text === '') return null
  const value = Number(text)
  return Number.isFinite(value) ? value : undefined
}

export const formatKg = (value: number): string => `${decimal.format(value)} kg`

/** Change between two weights in words, so the direction never depends on a colour or a sign. */
export function formatDelta(delta: number, unit = 'kg'): string {
  const rounded = Math.round(delta * 10) / 10
  if (rounded === 0) return 'aynı'
  return `${decimal.format(Math.abs(rounded))} ${unit} ${rounded > 0 ? 'fazla' : 'az'}`
}

export const formatClock = (iso: string): string =>
  new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })

/** "11 Ocak"; adds the year when it is not the current one. */
export function formatDayMonth(value: string | Date, now: Date = new Date()): string {
  // A bare `YYYY-MM-DD` is a local calendar day, not midnight UTC.
  const date =
    typeof value === 'string' ? new Date(value.length === 10 ? `${value}T00:00:00` : value) : value
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
}

/** "Pazartesi, 28 Aralık" */
export const formatWeekday = (date: Date): string =>
  `${date.toLocaleDateString('tr-TR', { weekday: 'long' })}, ${formatDayMonth(date, date)}`

/** Whole calendar days between a moment and now, in local time (today is 0). */
export function calendarDaysAgo(iso: string, now: Date = new Date()): number {
  const day = (date: Date): number => Date.parse(`${toLocalIsoDate(date)}T00:00:00Z`)
  return Math.max(0, Math.round((day(now) - day(new Date(iso))) / 86_400_000))
}

/** "bugün 08:20", "dün 21:40", "11 Ocak 09:15" */
export function formatWhen(iso: string, now: Date = new Date()): string {
  const days = calendarDaysAgo(iso, now)
  const day = days === 0 ? 'bugün' : days === 1 ? 'dün' : formatDayMonth(iso, now)
  return `${day} ${formatClock(iso)}`
}

/** "bugün", "dün", "6 gün önce" */
export function formatDaysAgo(iso: string, now: Date = new Date()): string {
  const days = calendarDaysAgo(iso, now)
  return days === 0 ? 'bugün' : days === 1 ? 'dün' : `${days} gün önce`
}

export const firstName = (fullName: string | null | undefined): string =>
  (fullName ?? '').trim().split(/\s+/)[0] || 'Danışan'

export const capitalize = (text: string): string =>
  text.charAt(0).toLocaleUpperCase('tr-TR') + text.slice(1)
