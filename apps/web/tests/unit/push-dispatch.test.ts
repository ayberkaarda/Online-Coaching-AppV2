import { describe, expect, it } from 'vitest'

import {
  buildMessages,
  findDeadTokens,
  parseRequest,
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
    const messages = buildMessages(['a', 'b'], 'message')
    expect(messages.map((message) => message.to)).toEqual(['a', 'b'])
    expect(messages[0]).toMatchObject({ body: 'Yeni bir mesajın var.', data: { url: '/chat' } })
  })

  it('finds only the tokens of uninstalled apps', () => {
    const response = {
      data: [
        { status: 'ok' },
        { status: 'error', details: { error: 'DeviceNotRegistered' } },
        { status: 'error', details: { error: 'MessageRateExceeded' } },
      ],
    }
    expect(findDeadTokens(['a', 'b', 'c'], response)).toEqual(['b'])
    expect(findDeadTokens(['a'], null)).toEqual([])
    expect(findDeadTokens(['a'], { errors: [] })).toEqual([])
  })

  it('never matches an empty secret', () => {
    expect(secretsMatch('abc', 'abc')).toBe(true)
    expect(secretsMatch('abd', 'abc')).toBe(false)
    expect(secretsMatch('ab', 'abc')).toBe(false)
    expect(secretsMatch('', '')).toBe(false)
    expect(secretsMatch(null, 'abc')).toBe(false)
  })
})
