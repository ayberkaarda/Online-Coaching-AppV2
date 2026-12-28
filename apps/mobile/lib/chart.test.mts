import assert from 'node:assert/strict'
import { test } from 'node:test'

const { joinSegments, nearestPoint, weightScale } = await import('./chart.ts')

test('the scale is round, contains every value and does not exaggerate', () => {
  for (const values of [[64.1, 67.9], [64.1, 64.4], [183.4], [58, 131]]) {
    const scale = weightScale(values)
    assert.ok(scale.min <= Math.min(...values) && scale.max >= Math.max(...values))
    assert.ok(scale.max - scale.min >= 2)
    assert.ok(scale.ticks.length >= 2 && scale.ticks.length <= 5, String(scale.ticks))
  }
})

test('a long gap breaks the line', () => {
  const at = (day: number) => ({ day, value: 60, date: '' })
  assert.deepEqual(
    joinSegments([at(0), at(3), at(25), at(28)]).map((segment) => segment.length),
    [2, 2]
  )
  assert.equal(nearestPoint([at(0), at(3), at(25)], 11)?.day, 3)
  assert.equal(nearestPoint([], 11), null)
})
