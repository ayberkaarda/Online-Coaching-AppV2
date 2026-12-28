import { describe, expect, it } from 'vitest'

import {
  buildMessages,
  parseRequest,
  readTickets,
  secretsMatch,
} from '../../../../supabase/functions/push-dispatch/dispatch'

const userId = '22222222-2222-2222-2222-222222222222'

describe('push-dispatch', () => {
  it('accepts only a user id with a known kind', () => {
    expect(parseRequest({ user_id: userId, kind: 'message' })).toEqual({ userId, kind: 'message' })
    for (const bad of [
      null,
      'x',
      {},
      { user_id: 'x', kind: 'message' },
      { user_id: userId, kind: 'promo' },
      { user_id: `${userId}&select=*`, kind: 'message' },
    ]) {
      expect(parseRequest(bad)).toBeNull()
    }
  })

  it('sends one generic message per device', () => {
    const messages = buildMessages(['a', 'b'], { userId, kind: 'message' })
    expect(messages.map((message) => message.to)).toEqual(['a', 'b'])
    expect(messages[0]).toMatchObject({
      body: 'Yeni bir mesajın var.',
      data: { url: '/chat', user_id: userId },
    })
  })

  it('separates uninstalled apps from delivery errors', () => {
    const response = {
      data: [
        { status: 'ok' },
        { status: 'error', details: { error: 'DeviceNotRegistered' } },
        { status: 'error', details: { error: 'MessageRateExceeded' } },
      ],
    }
    expect(readTickets(['a', 'b', 'c'], response)).toEqual({
      dead: ['b'],
      errors: ['MessageRateExceeded'],
    })
    // A missing ticket or an unreadable answer is a failure, never a silent success.
    expect(readTickets(['a', 'b'], { data: [{ status: 'ok' }] }).errors).toEqual(['Unknown'])
    expect(readTickets(['a'], null).errors).toEqual(['InvalidResponse'])
  })

  it('never matches an empty secret', () => {
    expect(secretsMatch('abc', 'abc')).toBe(true)
    expect(secretsMatch('abd', 'abc')).toBe(false)
    expect(secretsMatch('ab', 'abc')).toBe(false)
    expect(secretsMatch('', '')).toBe(false)
    expect(secretsMatch(null, 'abc')).toBe(false)
  })
})
