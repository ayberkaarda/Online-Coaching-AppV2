// The client list beside the client page: who is shown, in what order.

import type { CoachQueueItem, CoachQueueKind } from '@repo/api-client/hooks/useCoachQueue'
import type { Profile } from '@repo/types'

export type ClientFilter = 'all' | 'waiting' | 'streak-lost'

export interface ClientRow<P extends Profile = Profile> {
  profile: P
  /** Kinds of open work, oldest first. */
  waiting: CoachQueueKind[]
}

export const nameOf = (profile: Profile): string =>
  profile.full_name?.trim() || profile.email || 'İsimsiz'

/** Turkish-aware: "İrem" is found by "irem", "ışık" by "IŞIK". */
export const matchesName = (profile: Profile, search: string): boolean =>
  nameOf(profile).toLocaleLowerCase('tr-TR').includes(search.trim().toLocaleLowerCase('tr-TR'))

export function buildClientRows<P extends Profile>(
  profiles: readonly P[],
  queue: readonly CoachQueueItem[]
): ClientRow<P>[] {
  return profiles
    .filter((profile) => profile.role !== 'coach')
    .slice()
    .sort(
      (a, b) =>
        Number(b.is_active) - Number(a.is_active) || nameOf(a).localeCompare(nameOf(b), 'tr-TR')
    )
    .map((profile) => ({
      profile,
      waiting: [
        ...new Set(queue.filter((item) => item.clientId === profile.id).map((item) => item.kind)),
      ],
    }))
}

export const hasLostStreak = (profile: Profile): boolean =>
  profile.is_active && profile.current_streak === 0

export function filterClientRows(
  rows: readonly ClientRow[],
  filter: ClientFilter,
  search: string
): ClientRow[] {
  return rows.filter(
    (row) =>
      matchesName(row.profile, search) &&
      (filter === 'all' ||
        (filter === 'waiting' ? row.waiting.length > 0 : hasLostStreak(row.profile)))
  )
}
