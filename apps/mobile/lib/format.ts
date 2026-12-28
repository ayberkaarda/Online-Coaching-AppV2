// Turkish number and date text without Intl: Hermes ships partial locale data, so the same
// value could look different on two phones. Pure module, tested with node.

import { DAY_NAMES, type DayName } from '@repo/types'

const MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
] as const

const DAY_MS = 86_400_000

/** 1850 -> "1.850", 57.5 -> "57,5". At most `decimals` digits, no trailing zeros. */
export function formatNumber(value: number, decimals = 2): string {
  const factor = 10 ** decimals
  const rounded = Math.round(value * factor) / factor
  const [whole = '0', fraction] = Math.abs(rounded).toString().split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${rounded < 0 ? '−' : ''}${grouped}${fraction ? `,${fraction}` : ''}`
}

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

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** `YYYY-MM-DD` is a local calendar day; `new Date()` would read it as UTC. */
export function parseDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  if (iso.length === 10 && y && m && d) return new Date(y, m - 1, d)
  return new Date(iso)
}

/** Whole calendar days between two moments, on the local calendar. */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS)
}

export function dayNameOf(date: Date): DayName {
  // getDay() starts on Sunday, DAY_NAMES on Monday.
  return DAY_NAMES[(date.getDay() + 6) % 7] ?? 'Pazartesi'
}

/** "Salı, 12 Ocak" */
export function longDate(date: Date): string {
  return `${dayNameOf(date)}, ${date.getDate()} ${MONTHS[date.getMonth()] ?? ''}`
}

/** "12 Ocak"; the year is added when it is not this year. */
export function shortDate(date: Date, now: Date = new Date()): string {
  const text = `${date.getDate()} ${MONTHS[date.getMonth()] ?? ''}`
  return date.getFullYear() === now.getFullYear() ? text : `${text} ${date.getFullYear()}`
}

/** "14.05" */
export function clock(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}.${String(date.getMinutes()).padStart(2, '0')}`
}

/** "Bugün", "Dün", "Salı" (last six days), then the date. */
export function relativeDay(date: Date, now: Date = new Date()): string {
  const days = daysBetween(date, now)
  if (days <= 0) return 'Bugün'
  if (days === 1) return 'Dün'
  if (days < 7) return dayNameOf(date)
  return shortDate(date, now)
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
