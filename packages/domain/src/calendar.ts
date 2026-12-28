// Turkish number and calendar text without Intl: Hermes ships partial locale data, so the same
// value could look different on two devices.

/** Same words as `DAY_NAMES` in the types package; this package has no dependencies. */
const WEEKDAYS = [
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
  'Pazar',
] as const

export type WeekdayName = (typeof WEEKDAYS)[number]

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
  const [whole, fraction] = Math.abs(rounded).toString().split('.') as [string, string?]
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${rounded < 0 ? '−' : ''}${grouped}${fraction ? `,${fraction}` : ''}`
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

export function dayNameOf(date: Date): WeekdayName {
  // getDay() starts on Sunday, the list on Monday.
  return WEEKDAYS[(date.getDay() + 6) % 7] as WeekdayName
}

/** "Salı, 12 Ocak" */
export function longDate(date: Date): string {
  return `${dayNameOf(date)}, ${date.getDate()} ${MONTHS[date.getMonth()] as string}`
}

/** "12 Ocak"; the year is added when it is not this year. */
export function shortDate(date: Date, now: Date = new Date()): string {
  const text = `${date.getDate()} ${MONTHS[date.getMonth()] as string}`
  return date.getFullYear() === now.getFullYear() ? text : `${text} ${date.getFullYear()}`
}

/** "Bugün", "Dün", "Salı" (last six days), then the date. */
export function relativeDay(date: Date, now: Date = new Date()): string {
  const days = daysBetween(date, now)
  if (days <= 0) return 'Bugün'
  if (days === 1) return 'Dün'
  if (days < 7) return dayNameOf(date)
  return shortDate(date, now)
}
