// Rules of the coach's queue: headings, texts and where a row leads. Pure, tested with node.

import type { CoachQueueItem, CoachQueueKind } from '@repo/api-client'

import { age, clock, daysBetween, formatNumber } from './format'

export const QUEUE_KINDS: readonly { kind: CoachQueueKind; label: string }[] = [
  { kind: 'form', label: 'Form' },
  { kind: 'approval', label: 'Onay' },
  { kind: 'message', label: 'Mesaj' },
  { kind: 'silent', label: 'Sessiz' },
]

/** Part of the client page that answers the work. */
export type ClientSection = 'summary' | 'message' | 'form' | 'approval'

const SECTION_FOR: Record<CoachQueueKind, ClientSection> = {
  form: 'form',
  approval: 'approval',
  message: 'message',
  // A quiet client is answered with a message.
  silent: 'message',
}

/** Where a row leads. An approval names its program: one client can have several waiting. */
export function queueTarget(item: CoachQueueItem): {
  id: string
  section: ClientSection
  approval?: string
} {
  const target = { id: item.clientId, section: SECTION_FOR[item.kind] }
  return item.kind === 'approval' && item.refId ? { ...target, approval: item.refId } : target
}

/** The program that was asked for, never another one; without an id the newest. */
export function pickApproval<T extends { id: string }>(
  newestFirst: readonly T[],
  id: string | undefined
): T | undefined {
  return id ? newestFirst.find((item) => item.id === id) : newestFirst[0]
}

export interface QueueGroup {
  title: string
  items: CoachQueueItem[]
}

/** Oldest first, under the headings of the design. Empty headings are left out. */
export function groupQueue(items: readonly CoachQueueItem[], now: Date): QueueGroup[] {
  const old: CoachQueueItem[] = []
  const yesterday: CoachQueueItem[] = []
  const today: CoachQueueItem[] = []
  const sorted = [...items].sort((a, b) => Date.parse(a.waitingSince) - Date.parse(b.waitingSince))
  for (const item of sorted) {
    const days = daysBetween(new Date(item.waitingSince), now)
    ;(days >= 2 ? old : days === 1 ? yesterday : today).push(item)
  }
  return [
    { title: '2 gün ve daha eski', items: old },
    { title: 'Dün', items: yesterday },
    { title: 'Bugün', items: today },
  ].filter((group) => group.items.length > 0)
}

export function queueDetail(item: CoachQueueItem, now: Date): string {
  switch (item.kind) {
    case 'form': {
      const weight = Number(item.detail)
      return item.detail && Number.isFinite(weight) ? `Form, ${formatNumber(weight, 1)} kg` : 'Form'
    }
    case 'approval':
      return 'Program onayı bekliyor'
    case 'message': {
      const text = item.detail?.trim()
      const quote = text ? `“${text}”` : 'Fotoğraf gönderdi'
      return item.itemCount > 1 ? `${item.itemCount} mesaj: ${quote}` : quote
    }
    case 'silent':
      return `${daysBetween(new Date(item.waitingSince), now)} gündür kayıt yok`
  }
}

/** The time for today and yesterday, the age for anything older. */
export function queueTime(item: CoachQueueItem, now: Date): string {
  const since = new Date(item.waitingSince)
  return daysBetween(since, now) >= 2 ? age(since, now) : clock(since)
}
