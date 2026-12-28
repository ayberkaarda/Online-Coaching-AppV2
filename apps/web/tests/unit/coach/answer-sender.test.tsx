// The frame's part of a queued answer: when a message item is really done, and what happens to
// failed answers whose item has gone.

import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  useApproveProgram,
  useCoachQueue,
  useMarkConversationRead,
  useReviewFormCheck,
  useSendMessage,
} from '@repo/api-client'
import { queryKeys } from '@repo/api-client/query/keys'
import { toast } from 'sonner'

import {
  getQueueSession,
  resetQueueSession,
  scheduleAnswer,
  settleAnswers,
} from '@/lib/coach/queue-session'
import { useAnswerSender } from '@/lib/coach/use-answer-sender'

import { createHookWrapper, waitFor } from '../test-utils'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useApproveProgram: vi.fn(),
  useCoachQueue: vi.fn(),
  useMarkConversationRead: vi.fn(),
  useReviewFormCheck: vi.fn(),
  useSendMessage: vi.fn(),
}))

const markRead = vi.fn()
const sendMessage = vi.fn()

function setup(queue: unknown[] | undefined = undefined) {
  vi.mocked(useCoachQueue).mockReturnValue({
    isSuccess: queue !== undefined,
    data: queue,
  } as never)
  const { Wrapper, queryClient } = createHookWrapper()
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
  const view = renderHook(() => useAnswerSender('coach'), { wrapper: Wrapper })
  return { ...view, invalidate }
}

async function reply(key: string, seenIds: string[]): Promise<void> {
  scheduleAnswer({
    id: 'message:c1',
    key,
    kind: 'message',
    clientId: 'c1',
    clientName: 'Elif',
    work: { type: 'message', messageId: 'id-1', text: 'Tamam', seenIds },
  })
  await act(async () => void (await settleAnswers(1_000)))
}
const finishedKeys = (): string[] => getQueueSession().finished.map((item) => item.key)

beforeEach(() => {
  sessionStorage.clear()
  resetQueueSession()
  vi.clearAllMocks()
  markRead.mockResolvedValue(1)
  sendMessage.mockResolvedValue({})
  vi.mocked(useSendMessage).mockReturnValue({ mutateAsync: sendMessage } as never)
  vi.mocked(useMarkConversationRead).mockReturnValue({ mutateAsync: markRead } as never)
  vi.mocked(useReviewFormCheck).mockReturnValue({ mutateAsync: vi.fn() } as never)
  vi.mocked(useApproveProgram).mockReturnValue({ mutateAsync: vi.fn() } as never)
})

describe('a reply to a message', () => {
  it('closes the item when its newest message was on screen', async () => {
    setup()
    await reply('message:m2', ['m1', 'm2'])
    expect(markRead).toHaveBeenCalledWith({ clientId: 'c1', ids: ['m1', 'm2'] })
    expect(finishedKeys()).toEqual(['message:m2'])
  })

  it.each([
    ['the newest message was never shown', ['m1'], true],
    ['the conversation was not there yet', [], true],
    ['marking as read failed', ['m2'], false],
  ])('leaves the item open when %s', async (_case, seenIds, canMark) => {
    if (!canMark) markRead.mockRejectedValue(new Error('offline'))
    const { invalidate } = setup()
    await reply('message:m2', seenIds)
    expect(sendMessage).toHaveBeenCalledTimes(1)
    expect(getQueueSession()).toMatchObject({ answers: [], finished: [] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.coachQueue() })
  })
})

describe('a failed answer', () => {
  const item = { key: 'message:m3', kind: 'message', clientId: 'c1' }

  it('stays while the client has an open message, even a newer one', async () => {
    sendMessage.mockRejectedValue(new Error('offline'))
    setup([item])
    await reply('message:m2', ['m2'])
    expect(getQueueSession().answers).toHaveLength(1)
    expect(toast.info).not.toHaveBeenCalled()
  })

  it('goes with its item, and the coach still gets the text', async () => {
    sendMessage.mockRejectedValue(new Error('offline'))
    setup([])
    await reply('message:m2', ['m2'])
    await waitFor(() => expect(getQueueSession().answers).toEqual([]))
    expect(toast.info).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('Elif'),
      expect.objectContaining({ description: 'Tamam', duration: Infinity })
    )
  })
})
