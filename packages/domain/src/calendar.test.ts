import { expect, test } from 'vitest'

import {
  dayNameOf,
  daysBetween,
  formatNumber,
  longDate,
  parseDay,
  relativeDay,
  shortDate,
} from './calendar'

const now = new Date(2026, 0, 13, 9, 30) // Tuesday

test('numbers use a comma for decimals and a dot for thousands', () => {
  expect(formatNumber(57.5)).toBe('57,5')
  expect(formatNumber(11840)).toBe('11.840')
  expect(formatNumber(1284567.891, 1)).toBe('1.284.567,9')
  expect(formatNumber(-0.8, 1)).toBe('−0,8')
  expect(formatNumber(64.049999, 1)).toBe('64')
})

test('a calendar day is read in local time, a moment as it is', () => {
  expect(parseDay('2026-01-13').getDate()).toBe(13)
  expect(parseDay('2026-01-13').getHours()).toBe(0)
  expect(parseDay(now.toISOString()).getTime()).toBe(now.getTime())
})

test('days are counted on the calendar, not in hours', () => {
  expect(daysBetween(new Date(2026, 0, 12, 23, 59), new Date(2026, 0, 13, 0, 1))).toBe(1)
  expect(daysBetween(now, now)).toBe(0)
})

test('day names start on Monday and end on Sunday', () => {
  expect(dayNameOf(new Date(2026, 0, 12))).toBe('Pazartesi')
  expect(dayNameOf(new Date(2026, 0, 18))).toBe('Pazar')
  expect(longDate(now)).toBe('Salı, 13 Ocak')
})

test('dates near today are named, others are written out', () => {
  expect(relativeDay(new Date(2026, 0, 13, 0, 1), now)).toBe('Bugün')
  expect(relativeDay(new Date(2026, 0, 12, 23, 59), now)).toBe('Dün')
  expect(relativeDay(new Date(2026, 0, 9), now)).toBe('Cuma')
  expect(relativeDay(new Date(2026, 0, 2), now)).toBe('2 Ocak')
  expect(shortDate(new Date(2025, 11, 29), now)).toBe('29 Aralık 2025')
  // Without a moment to compare with, both use the real one.
  expect(shortDate(new Date())).not.toMatch(/\d{4}/)
  expect(relativeDay(new Date())).toBe('Bugün')
})
