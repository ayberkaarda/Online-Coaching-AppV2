'use client'

// The coach's work list: pending form checks, programs to approve, unread messages and
// clients who went quiet. The query lives in the database (`coach_queue`), so the aal2
// gate applies and the browser makes one request instead of four.

import { useQuery } from '@tanstack/react-query'

import { useSupabaseClient } from '../context'
import { queryKeys } from '../query/keys'
import { wrapSupabaseError } from '../query/supabase-error'

export type CoachQueueKind = 'form' | 'approval' | 'message' | 'silent'

export interface CoachQueueItem {
  /** Stable list key; a silent client has no source row, so `refId` can be null. */
  key: string
  kind: CoachQueueKind
  clientId: string
  clientName: string
  refId: string | null
  waitingSince: string
  /** Weight for a form check, last message text for a message, otherwise null. */
  detail: string | null
  itemCount: number
}

/** New messages and forms should appear without a reload while the coach works. */
const REFRESH_MS = 60_000

export function useCoachQueue(enabled = true) {
  const supabase = useSupabaseClient()
  return useQuery({
    queryKey: queryKeys.coachQueue(),
    enabled,
    refetchInterval: REFRESH_MS,
    queryFn: async (): Promise<CoachQueueItem[]> => {
      const { data, error } = await supabase.rpc('coach_queue')
      if (error) throw wrapSupabaseError(error, { table: 'coach_queue', op: 'select' })
      return data.map((row) => ({
        key: `${row.kind}:${row.ref_id ?? row.client_id}`,
        kind: row.kind as CoachQueueKind,
        clientId: row.client_id,
        clientName: row.client_name,
        refId: row.ref_id ?? null,
        waitingSince: row.waiting_since,
        detail: row.detail ?? null,
        itemCount: row.item_count,
      }))
    },
  })
}
