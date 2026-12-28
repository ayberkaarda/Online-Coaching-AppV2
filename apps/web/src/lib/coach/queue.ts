// Pure rules of the coach queue: what is shown, in which order and under which heading.

import type { CoachQueueItem, CoachQueueKind } from '@repo/api-client'

import { calendarDaysAgo, formatClock, formatNumber } from '@/lib/format'

export const QUEUE_KINDS = ['form', 'approval', 'message', 'silent'] as const

export const KIND_LABELS: Record<CoachQueueKind, string> = {
  form: 'Form',
  approval: 'Onay',
  message: 'Mesaj',
  silent: 'Sessiz',
}

export type QueueFilter = 'all' | CoachQueueKind

export function parseFilter(value: string | null): QueueFilter {
  return (QUEUE_KINDS as readonly (string | null)[]).includes(value)
    ? (value as CoachQueueKind)
    : 'all'
}

/**
 * Identity of a work item on screen. A conversation keeps its id when another message
 * arrives, so a half-written answer is not lost; `item.key` changes with every message.
 */
export const itemId = (item: CoachQueueItem): string =>
  item.kind === 'message' ? `message:${item.clientId}` : item.key

export interface QueueGroup {
  id: 'old' | 'yesterday' | 'today' | 'later'
  title: string
  items: CoachQueueItem[]
}

/**
 * Groups by waiting age, oldest first. Items the coach put off come after everything else,
 * in the order they were put off.
 */
export function groupQueue(
  items: readonly CoachQueueItem[],
  postponed: readonly string[],
  now: Date
): QueueGroup[] {
  const groups: QueueGroup[] = [
    { id: 'old', title: '2 gün ve daha eski', items: [] },
    { id: 'yesterday', title: 'Dün', items: [] },
    { id: 'today', title: 'Bugün', items: [] },
    { id: 'later', title: 'Sonraya bıraktıkların', items: [] },
  ]
  const [old, yesterday, today, later] = groups as [QueueGroup, QueueGroup, QueueGroup, QueueGroup]

  const sorted = [...items].sort((a, b) => Date.parse(a.waitingSince) - Date.parse(b.waitingSince))
  for (const item of sorted) {
    if (postponed.includes(itemId(item))) {
      later.items.push(item)
      continue
    }
    const days = calendarDaysAgo(item.waitingSince, now)
    ;(days === 0 ? today : days === 1 ? yesterday : old).items.push(item)
  }
  later.items.sort((a, b) => postponed.indexOf(itemId(a)) - postponed.indexOf(itemId(b)))
  return groups.filter((group) => group.items.length > 0)
}

export function countByKind(items: readonly CoachQueueItem[]): Record<CoachQueueKind, number> {
  const counts: Record<CoachQueueKind, number> = { form: 0, approval: 0, message: 0, silent: 0 }
  for (const item of items) counts[item.kind] += 1
  return counts
}

/** Second line of a list row. */
export function describeItem(item: CoachQueueItem, now: Date): string {
  switch (item.kind) {
    case 'form': {
      const weight = Number(item.detail)
      return item.detail && Number.isFinite(weight)
        ? `Form check, ${formatNumber(weight)} kg`
        : 'Form check'
    }
    case 'approval':
      return 'Program onayı bekliyor'
    case 'message': {
      const text = item.detail?.trim()
      const quote = text ? `“${text}”` : 'Fotoğraf gönderdi'
      return item.itemCount > 1 ? `${item.itemCount} mesaj: ${quote}` : quote
    }
    case 'silent':
      return `${calendarDaysAgo(item.waitingSince, now)} gündür kayıt yok`
  }
}

/** Right side of a list row: the clock for yesterday and today, the age for anything older. */
export function waitingLabel(iso: string, now: Date): string {
  const days = calendarDaysAgo(iso, now)
  return days >= 2 ? `${days} gün` : formatClock(iso)
}

/** The item to open after `id` leaves its place. `ordered` is the list as shown. */
export function nextAfter(ordered: readonly CoachQueueItem[], id: string): CoachQueueItem | null {
  const index = ordered.findIndex((item) => itemId(item) === id)
  if (index === -1) return ordered[0] ?? null
  return ordered[index + 1] ?? ordered.find((item) => itemId(item) !== id) ?? null
}
