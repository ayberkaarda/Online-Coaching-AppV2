import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  SEND_DELAY_MS,
  flushAnswers,
  getQueueSession,
  hasWaitingAnswers,
  postpone,
  resetQueueSession,
  scheduleAnswer,
  setDraft,
  undoAnswer,
} from '@/lib/coach/queue-session'

const ANSWER = {
  id: 'form:1',
  key: 'form:1',
  kind: 'form',
  clientId: 'c1',
  clientName: 'Elif Şahin',
} as const

beforeEach(() => {
  vi.useFakeTimers()
  resetQueueSession()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('queue session', () => {
  it('sends only after the undo window and clears the draft', async () => {
    const run = vi.fn().mockResolvedValue(undefined)
    setDraft('form:1', 'Çok iyi')
    postpone('form:1')
    scheduleAnswer({ ...ANSWER, run })

    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS - 1)
    expect(run).not.toHaveBeenCalled()
    expect(hasWaitingAnswers()).toBe(true)

    await vi.advanceTimersByTimeAsync(1)
    expect(run).toHaveBeenCalledTimes(1)
    expect(getQueueSession()).toMatchObject({ drafts: {}, answers: [], postponed: [] })
    expect(getQueueSession().finished.map((item) => item.key)).toEqual(['form:1'])
  })

  it('undo keeps the draft and nothing is sent', async () => {
    const run = vi.fn().mockResolvedValue(undefined)
    setDraft('form:1', 'Çok iyi')
    scheduleAnswer({ ...ANSWER, run })

    expect(undoAnswer('form:1')).toBe(true)
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS * 2)
    expect(run).not.toHaveBeenCalled()
    expect(getQueueSession().drafts['form:1']).toBe('Çok iyi')
  })

  it('a failed answer comes back with its text and can no longer be undone', async () => {
    const run = vi.fn().mockRejectedValue(new Error('offline'))
    setDraft('form:1', 'Çok iyi')
    scheduleAnswer({ ...ANSWER, run })
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS)

    expect(getQueueSession().answers[0]?.status).toBe('failed')
    expect(getQueueSession().drafts['form:1']).toBe('Çok iyi')
    expect(getQueueSession().finished).toEqual([])
    expect(hasWaitingAnswers()).toBe(false)
    expect(undoAnswer('form:1')).toBe(false)
  })

  it('flushing sends at once and never twice', async () => {
    const run = vi.fn().mockResolvedValue(undefined)
    scheduleAnswer({ ...ANSWER, run })
    await flushAnswers()
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS * 2)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('a reset drops drafts and cancels what is waiting', async () => {
    const run = vi.fn().mockResolvedValue(undefined)
    setDraft('form:1', 'Çok iyi')
    scheduleAnswer({ ...ANSWER, run })
    resetQueueSession()
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS * 2)
    expect(run).not.toHaveBeenCalled()
    expect(getQueueSession().drafts).toEqual({})
  })
})
