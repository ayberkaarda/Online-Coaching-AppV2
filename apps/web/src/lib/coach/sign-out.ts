// Signing out ends the session that running and delayed sends need. They get a few seconds to
// arrive; if something is left, the coach decides.

import type { Mutation, QueryClient } from '@tanstack/react-query'

import { AlreadyHandledError } from '@repo/api-client/query/supabase-error'

import { settleAnswers } from '@/lib/coach/queue-session'
import { hasDrafts } from '@/lib/drafts'

export const SIGN_OUT_WAIT_MS = 5_000

/** Waits for everything that is being written right now. False when something did not arrive. */
async function settleMutations(queryClient: QueryClient, timeoutMs: number): Promise<boolean> {
  const cache = queryClient.getMutationCache()
  const running: Mutation[] = cache
    .getAll()
    .filter((mutation) => mutation.state.status === 'pending')
  const isPending = (): boolean => running.some((mutation) => mutation.state.status === 'pending')

  if (isPending()) {
    await new Promise<void>((resolve) => {
      const finish = (): void => {
        clearTimeout(timer)
        unsubscribe()
        resolve()
      }
      const timer = setTimeout(finish, timeoutMs)
      const unsubscribe = cache.subscribe(() => {
        if (!isPending()) finish()
      })
    })
  }
  return running.every(
    ({ state }) => state.status === 'success' || state.error instanceof AlreadyHandledError
  )
}

/** True when the coach can be signed out: nothing is left, or they said to leave anyway. */
export async function confirmSignOut(
  queryClient: QueryClient,
  timeoutMs = SIGN_OUT_WAIT_MS
): Promise<boolean> {
  const [unsent, isAllWritten] = await Promise.all([
    settleAnswers(timeoutMs),
    settleMutations(queryClient, timeoutMs),
  ])

  const problems: string[] = []
  if (unsent.length > 0) {
    const names = [...new Set(unsent.map((answer) => answer.clientName))].join(', ')
    problems.push(
      `Gönderilemeyen yanıtın var: ${names}. Çıkarsan bu sekmede saklanır, yeniden girince geri gelir.`
    )
  } else if (!isAllWritten) {
    problems.push('Son yaptığın işlem kaydedilemedi. Çıkarsan kaybolur.')
  }
  if (hasDrafts()) problems.push('Kaydedilmemiş plan değişikliklerin silinecek.')

  return problems.length === 0 || window.confirm(`${problems.join('\n\n')}\n\nYine de çıkılsın mı?`)
}
