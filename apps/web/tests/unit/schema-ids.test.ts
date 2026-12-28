import { describe, expect, it } from 'vitest'

import { notificationSchema } from '@repo/types/schemas'

const message = { title: 'Duyuru', message: 'Merhaba' }

describe('id validation in shared schemas', () => {
  it('accepts every id PostgreSQL accepts, not only RFC 9562 variants', () => {
    const target = '11111111-1111-1111-1111-111111111111'
    expect(notificationSchema.safeParse({ ...message, target }).success).toBe(true)
  })

  it('rejects a malformed id with the Turkish message', () => {
    const result = notificationSchema.safeParse({ ...message, target: 'not-an-id' })
    expect(result.error?.issues[0]?.message).toBe('Geçersiz kayıt kimliği.')
  })
})
