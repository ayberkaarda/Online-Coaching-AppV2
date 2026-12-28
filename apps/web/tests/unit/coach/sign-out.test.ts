import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  openQueueSession,
  resetQueueSession,
  scheduleAnswer,
  setAnswerSender,
  type OutgoingAnswer,
} from '@/lib/coach/queue-session'
import { confirmSignOut } from '@/lib/coach/sign-out'
import { clearDrafts } from '@/lib/drafts'

const ANSWER: OutgoingAnswer = {
  id: 'message:c1',
  key: 'message:m1',
  kind: 'message',
  clientId: 'c1',
  clientName: 'Elif Şahin',
  work: { type: 'message', messageId: 'id-1', text: 'Selam', seenIds: [] },
}

let queryClient: QueryClient
const confirm = vi.fn()

beforeEach(() => {
  sessionStorage.clear()
  resetQueueSession()
  clearDrafts()
  openQueueSession('coach')
  queryClient = new QueryClient()
  confirm.mockReset().mockReturnValue(false)
  vi.stubGlobal('confirm', confirm)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

const write = (mutationFn: () => Promise<unknown>): void => {
  void queryClient
    .getMutationCache()
    .build(queryClient, { mutationFn })
    .execute(undefined)
    .catch(() => undefined)
}

describe('signing out', () => {
  it('sends what still waits and leaves without a question', async () => {
    const send = vi.fn().mockResolvedValue(undefined)
    setAnswerSender(send)
    scheduleAnswer(ANSWER)
    expect(await confirmSignOut(queryClient)).toBe(true)
    expect(send).toHaveBeenCalledTimes(1)
    expect(confirm).not.toHaveBeenCalled()
  })

  it('keeps the coach signed in when a send fails, unless they leave anyway', async () => {
    setAnswerSender(vi.fn().mockRejectedValue(new Error('offline')))
    scheduleAnswer(ANSWER)
    expect(await confirmSignOut(queryClient)).toBe(false)
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Elif Şahin'))

    confirm.mockReturnValue(true)
    expect(await confirmSignOut(queryClient)).toBe(true)
  })

  it('waits for a message that is being sent from the chat, and says when it failed', async () => {
    let arrive: (value: unknown) => void = () => undefined
    write(() => new Promise((resolve) => (arrive = resolve)))
    const leaving = confirmSignOut(queryClient)
    // The write itself starts a moment after the mutation does.
    await new Promise((resolve) => setTimeout(resolve, 0))
    arrive(null)
    expect(await leaving).toBe(true)

    write(() => Promise.reject(new Error('offline')))
    expect(await confirmSignOut(queryClient)).toBe(false)
    expect(confirm).toHaveBeenCalledTimes(1)
  })
})
