import { calendarDaysAgo, formatDayMonth } from '@/lib/format'

/** A form older than a week, or none at all, is late. */
export const CHECKIN_LATE_AFTER_DAYS = 7

export const isCheckinLate = (lastCheckin: string | undefined, now: Date): boolean =>
  lastCheckin === undefined || calendarDaysAgo(lastCheckin, now) > CHECKIN_LATE_AFTER_DAYS

export function describeCheckin(lastCheckin: string | undefined, now: Date): string {
  if (lastCheckin === undefined) return 'Hiç form göndermedi'
  const day = formatDayMonth(lastCheckin, now)
  return isCheckinLate(lastCheckin, now) ? `Son form ${day}, gecikti` : `Son form ${day}`
}
