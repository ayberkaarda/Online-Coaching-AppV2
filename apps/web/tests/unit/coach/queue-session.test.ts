import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AlreadyHandledError } from '@repo/api-client/query/supabase-error'

import { readOutbox } from '@/lib/coach/outbox'
import {
  SEND_DELAY_MS,
  dropUnreachableAnswers,
  getQueueSession,
  hasWaitingAnswers,
  openQueueSession,
  postpone,
  resetQueueSession,
  scheduleAnswer,
  setAnswerSender,
  setDraft,
  settleAnswers,
  undoAnswer,
  type OutgoingAnswer,
} from '@/lib/coach/queue-session'

const COACH = 'coach-1'
const ANSWER: OutgoingAnswer = {
  id: 'form:1',
  key: 'form:1',
  kind: 'form',
  clientId: 'c1',
  clientName: 'Elif Şahin',
  work: { type: 'form', formCheckId: '1', text: 'Çok iyi' },
}
const message = (messageId: string, text: string): OutgoingAnswer => ({
  ...ANSWER,
  id: 'message:c1',
  key: 'message:m9',
  kind: 'message',
  work: { type: 'message', messageId, text, seenIds: ['m8', 'm9'] },
})

const send = vi.fn()

/** What a reload does: memory is gone, the storage of the tab stays. */
function reload(): void {
  resetQueueSession()
}

beforeEach(() => {
  vi.useFakeTimers()
  sessionStorage.clear()
  resetQueueSession()
  send.mockReset().mockResolvedValue(true)
  setAnswerSender(send)
  openQueueSession(COACH)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('queue session', () => {
  it('sends only after the undo window and clears the draft', async () => {
    setDraft('form:1', 'Çok iyi')
    postpone('form:1')
    scheduleAnswer(ANSWER)

    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS - 1)
    expect(send).not.toHaveBeenCalled()
    expect(hasWaitingAnswers()).toBe(true)

    await vi.advanceTimersByTimeAsync(1)
    expect(send).toHaveBeenCalledTimes(1)
    expect(getQueueSession()).toMatchObject({ drafts: {}, answers: [], postponed: [] })
    expect(getQueueSession().finished.map((item) => item.key)).toEqual(['form:1'])
  })

  it('undo keeps the draft and nothing is sent', async () => {
    setDraft('form:1', 'Çok iyi')
    scheduleAnswer(ANSWER)

    expect(undoAnswer('form:1')).toBe(true)
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS * 2)
    expect(send).not.toHaveBeenCalled()
    expect(getQueueSession().drafts['form:1']).toBe('Çok iyi')
    expect(readOutbox(COACH)).toEqual([])
  })

  it('a failed answer comes back with its text and can no longer be undone', async () => {
    send.mockRejectedValue(new Error('offline'))
    setDraft('form:1', 'Çok iyi')
    scheduleAnswer(ANSWER)
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)

    expect(getQueueSession().answers[0]?.status).toBe('failed')
    expect(getQueueSession().drafts['form:1']).toBe('Çok iyi')
    expect(getQueueSession().finished).toEqual([])
    expect(hasWaitingAnswers()).toBe(false)
    expect(undoAnswer('form:1')).toBe(false)
  })

  it('settling sends at once and never twice', async () => {
    scheduleAnswer(ANSWER)
    expect(await settleAnswers(5_000)).toEqual([])
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS * 2)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('a reset drops drafts and cancels what is waiting', async () => {
    setDraft('form:1', 'Çok iyi')
    scheduleAnswer(ANSWER)
    resetQueueSession()
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS * 2)
    expect(send).not.toHaveBeenCalled()
    expect(getQueueSession().drafts).toEqual({})
  })

  it('an answer that was handled elsewhere leaves the queue instead of failing', async () => {
    send.mockRejectedValue(new AlreadyHandledError('Daha önce karara bağlanmış.'))
    scheduleAnswer(ANSWER)
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)
    expect(getQueueSession().answers).toEqual([])
    expect(getQueueSession().finished.map((item) => item.key)).toEqual(['form:1'])
    expect(readOutbox(COACH)).toEqual([])
  })
})

describe('items that stay open', () => {
  it('an answer that leaves something unread lets the item come back', async () => {
    send.mockResolvedValue(false)
    setDraft('message:c1', 'Selam')
    scheduleAnswer(message('id-1', 'Selam'))
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)
    expect(getQueueSession()).toMatchObject({ drafts: {}, answers: [], finished: [] })
    expect(readOutbox(COACH)).toEqual([])
  })

  it('drops failed answers without an item, keeps their text and spares the others', async () => {
    send.mockRejectedValue(new Error('offline'))
    setDraft('form:1', 'Çok iyi')
    scheduleAnswer(ANSWER)
    scheduleAnswer(message('id-1', 'Selam'))
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)

    // The client wrote again: another key, the same item.
    expect(dropUnreachableAnswers(new Set(['message:c1'])).map(({ id }) => id)).toEqual(['form:1'])
    expect(getQueueSession().answers.map(({ id }) => id)).toEqual(['message:c1'])
    expect(getQueueSession().drafts['form:1']).toBe('Çok iyi')
    expect(readOutbox(COACH).map(({ id }) => id)).toEqual(['message:c1'])
    expect(await settleAnswers(0)).toHaveLength(1)
    dropUnreachableAnswers(new Set())
    expect(await settleAnswers(0)).toEqual([])
  })

  it('does not touch an answer that is still waiting to leave', () => {
    scheduleAnswer(ANSWER)
    expect(dropUnreachableAnswers(new Set())).toEqual([])
    expect(hasWaitingAnswers()).toBe(true)
  })
})

describe('answers that outlive the page', () => {
  it('leave right after a reload in the undo window, once, with the same message id', async () => {
    scheduleAnswer(message('id-1', 'Selam'))
    reload()
    expect(send).not.toHaveBeenCalled()

    openQueueSession(COACH)
    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenCalledTimes(1)
    expect(send.mock.calls[0]?.[0]).toMatchObject({
      clientId: 'c1',
      work: { messageId: 'id-1', text: 'Selam', seenIds: ['m8', 'm9'] },
    })
    expect(readOutbox(COACH)).toEqual([])

    reload()
    openQueueSession(COACH)
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('are sent again when the page went away before the server answered', async () => {
    send.mockReturnValueOnce(new Promise(() => undefined))
    scheduleAnswer(message('id-1', 'Selam'))
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)
    expect(readOutbox(COACH)).toHaveLength(1)

    reload()
    openQueueSession(COACH)
    await vi.advanceTimersByTimeAsync(0)
    expect(send.mock.calls.map(([answer]) => answer.work.messageId)).toEqual(['id-1', 'id-1'])
    expect(readOutbox(COACH)).toEqual([])
  })

  it('never reach another account, and wait for their own', async () => {
    scheduleAnswer(ANSWER)
    reload()
    openQueueSession('coach-2')
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS * 2)
    expect(send).not.toHaveBeenCalled()
    expect(getQueueSession().answers).toEqual([])

    openQueueSession(COACH)
    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('a failed one comes back with its text and waits for the coach', async () => {
    send.mockRejectedValue(new Error('offline'))
    scheduleAnswer(ANSWER)
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)
    reload()
    openQueueSession(COACH)
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS * 2)
    expect(send).toHaveBeenCalledTimes(1)
    expect(getQueueSession().answers[0]?.status).toBe('failed')
    expect(getQueueSession().drafts['form:1']).toBe('Çok iyi')
  })

  it('an answer that arrives after signing out is not sent again later', async () => {
    let arrive: () => void = () => undefined
    send.mockReturnValueOnce(new Promise<boolean>((resolve) => (arrive = () => resolve(true))))
    scheduleAnswer(ANSWER)
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)
    resetQueueSession()
    arrive()
    await vi.advanceTimersByTimeAsync(0)
    expect(readOutbox(COACH)).toEqual([])
    expect(getQueueSession().finished).toEqual([])
  })

  it('an undo window that ends while the screens are closed is made up for', async () => {
    scheduleAnswer(ANSWER)
    setAnswerSender(null)
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)
    expect(send).not.toHaveBeenCalled()
    setAnswerSender(send)
    openQueueSession(COACH)
    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('another try keeps the message id only for the same text', async () => {
    send.mockRejectedValue(new Error('lost answer'))
    const messageIds = (): unknown[] => send.mock.calls.map(([answer]) => answer.work.messageId)
    scheduleAnswer(message('id-1', 'Selam'))
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)
    scheduleAnswer(message('id-2', 'Selam'))
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)
    scheduleAnswer(message('id-3', 'Selam, nasılsın?'))
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)
    expect(messageIds()).toEqual(['id-1', 'id-1', 'id-3'])
  })

  it('ignores a stored value it cannot read', () => {
    resetQueueSession()
    sessionStorage.setItem(`coach-outbox:${COACH}`, '[{"id":1}]')
    openQueueSession(COACH)
    expect(getQueueSession().answers).toEqual([])
  })
})

describe('settling before signing out', () => {
  it('waits for an answer that is already on its way', async () => {
    let arrive: () => void = () => undefined
    send.mockReturnValueOnce(new Promise<boolean>((resolve) => (arrive = () => resolve(true))))
    scheduleAnswer(ANSWER)
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)

    const settled = vi.fn()
    void settleAnswers(5_000).then(settled)
    await vi.advanceTimersByTimeAsync(4_000)
    expect(settled).not.toHaveBeenCalled()
    arrive()
    await vi.advanceTimersByTimeAsync(0)
    expect(settled).toHaveBeenCalledWith([])
  })

  it('gives up after the time limit and names what is left', async () => {
    send.mockReturnValueOnce(new Promise(() => undefined))
    scheduleAnswer(ANSWER)
    const settled = vi.fn()
    void settleAnswers(5_000).then(settled)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(settled.mock.calls[0]?.[0]).toMatchObject([{ id: 'form:1', status: 'sending' }])
    expect(readOutbox(COACH)).toHaveLength(1)
  })
})
