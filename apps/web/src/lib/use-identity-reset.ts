'use client'

// Nothing of one account may stay for the next one. Every way the account can change ends in
// the cached session: signing in and out here, the same in another tab, a session that ran
// out. So the cached session is watched, not the single events.

import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { queryKeyRoots } from '@repo/api-client/query/keys'

import { resetQueueSession } from '@/lib/coach/queue-session'
import { clearDrafts } from '@/lib/drafts'

const SESSION_ROOT = queryKeyRoots.session[0]

/**
 * Clears the query cache, the queue session, the drafts and the open messages when the signed-in account changes
 * or signs out. Runs before anything is drawn with the new session.
 *
 * Returns a number that grows when one account directly replaces another. Use it as a key:
 * components that are already on screen would otherwise keep showing what they had.
 */
export function useIdentityReset(): number {
  const queryClient = useQueryClient()
  const [switches, setSwitches] = useState(0)

  useEffect(() => {
    const cache = queryClient.getQueryCache()
    const readUserId = (): string | null | undefined => {
      const session = queryClient.getQueryData<Session | null>(queryKeyRoots.session)
      return session === undefined ? undefined : (session?.user.id ?? null)
    }
    let userId = readUserId()

    return cache.subscribe((event) => {
      if (event.type !== 'updated' || event.query.queryKey[0] !== SESSION_ROOT) return
      const next = readUserId()
      if (next === undefined || next === userId) return
      const previous = userId
      userId = next
      if (previous === undefined) return

      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_ROOT })
      queryClient.getMutationCache().clear()
      resetQueueSession()
      clearDrafts()
      // Some stay until they are closed and carry a client's name and the coach's words.
      if (previous !== null) toast.dismiss()
      if (previous !== null && next !== null) setSwitches((count) => count + 1)
    })
  }, [queryClient])

  return switches
}
