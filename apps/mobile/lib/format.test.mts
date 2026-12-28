import assert from 'node:assert/strict'
import { test } from 'node:test'

const f = await import('./format.ts')

test('numbers use a comma for decimals and a dot for thousands', () => {
  assert.equal(f.formatNumber(57.5), '57,5')
  assert.equal(f.formatNumber(60), '60')
  assert.equal(f.formatNumber(11840), '11.840')
  assert.equal(f.formatNumber(1284567.891, 1), '1.284.567,9')
  assert.equal(f.formatNumber(-0.8, 1), '−0,8')
  assert.equal(f.formatNumber(64.049999, 1), '64')
})

test('decimal input accepts comma and dot, and never turns nothing into zero', () => {
  assert.equal(f.parseDecimal('57,5'), 57.5)
  assert.equal(f.parseDecimal(' 57.5 '), 57.5)
  assert.equal(f.parseDecimal('0'), 0)
  for (const text of ['', '  ', ',', 'abc', '1.2.3', '-4', '5 kg']) {
    assert.equal(f.parseDecimal(text), null, text)
  }
})

test('a calendar day is read in local time and dates are relative', () => {
  const now = new Date(2026, 0, 13, 9, 30) // Tuesday
  assert.equal(f.parseDay('2026-01-13').getDate(), 13)
  assert.equal(f.longDate(now), 'Salı, 13 Ocak')
  assert.equal(f.relativeDay(new Date(2026, 0, 13, 0, 1), now), 'Bugün')
  assert.equal(f.relativeDay(new Date(2026, 0, 12, 23, 59), now), 'Dün')
  assert.equal(f.relativeDay(new Date(2026, 0, 9), now), 'Cuma')
  assert.equal(f.relativeDay(new Date(2025, 11, 29), now), '29 Aralık 2025')
})

test('age and countdown stay short', () => {
  const now = new Date(2026, 0, 13, 12, 0)
  assert.equal(f.age(new Date(2026, 0, 13, 11, 59, 50), now), 'şimdi')
  assert.equal(f.age(new Date(2026, 0, 13, 11, 35), now), '25 dk')
  assert.equal(f.age(new Date(2026, 0, 13, 9, 0), now), '3 sa')
  assert.equal(f.age(new Date(2026, 0, 9, 9, 0), now), '4 gün')
  assert.equal(f.countdown(48), '0.48')
  assert.equal(f.countdown(65), '1.05')
  assert.equal(f.countdown(-3), '0.00')
})
