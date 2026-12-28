// A broadcast is stored as one row per client. The list shows it once, with who has read it.

import type { Notification } from '@repo/types'

export interface SentNotification {
  key: string
  title: string | null
  message: string
  createdAt: string
  clientIds: string[]
  readCount: number
}

/** Rows of one insert share the timestamp, so time, title and message identify a broadcast. */
export function groupSentNotifications(rows: readonly Notification[]): SentNotification[] {
  const groups = new Map<string, SentNotification>()
  for (const row of rows) {
    const key = [row.created_at, row.title ?? '', row.message].join('\n')
    const group = groups.get(key) ?? {
      key: row.id,
      title: row.title,
      message: row.message,
      createdAt: row.created_at,
      clientIds: [],
      readCount: 0,
    }
    group.clientIds.push(row.client_id)
    if (row.is_read) group.readCount += 1
    groups.set(key, group)
  }
  return [...groups.values()]
}
