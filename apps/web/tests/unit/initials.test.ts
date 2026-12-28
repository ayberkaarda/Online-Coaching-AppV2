import { describe, expect, it } from 'vitest'

import { getInitials } from '@/lib/utils'

describe('getInitials', () => {
  it.each([
    ['Elif Şahin', 'EŞ'],
    ['irem ılgaz', 'İI'],
    ['Ayşe Nur Çağlar', 'AÇ'],
    ['  Kaan  ', 'K'],
    ['', '?'],
    [null, '?'],
    [undefined, '?'],
  ])('%s -> %s', (name, expected) => {
    expect(getInitials(name)).toBe(expected)
  })
})
