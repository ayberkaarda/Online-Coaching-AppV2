import assert from 'node:assert/strict'
import { test } from 'node:test'

const { messagesToMarkRead } = await import('./chat.ts')

const message = (id: string, receiver: string, read = false) => ({
  id,
  receiver_id: receiver,
  read_at: read ? '2026-01-13T09:00:00Z' : null,
})
// Newest first, as the list shows them.
const thread = [
  message('5', 'me'),
  message('4', 'coach'),
  message('3', 'me'),
  message('2', 'me', true),
]
const view = { focused: true, active: true, lowestVisibleId: '5' }

test('marks the loaded unread messages when the newest one is on the screen', () => {
  assert.deepEqual(messagesToMarkRead(thread, 'me', view), ['5', '3'])
  assert.deepEqual(messagesToMarkRead([], 'me', view), [])
})

test('nothing is read while scrolled up, on another screen or in the background', () => {
  assert.deepEqual(messagesToMarkRead(thread, 'me', { ...view, lowestVisibleId: '3' }), [])
  assert.deepEqual(messagesToMarkRead(thread, 'me', { ...view, lowestVisibleId: null }), [])
  assert.deepEqual(messagesToMarkRead(thread, 'me', { ...view, focused: false }), [])
  assert.deepEqual(messagesToMarkRead(thread, 'me', { ...view, active: false }), [])
})

test('a message that arrives below the screen waits until it is seen', () => {
  const longer = [message('6', 'me'), ...thread]
  assert.deepEqual(messagesToMarkRead(longer, 'me', view), [])
  assert.deepEqual(messagesToMarkRead(longer, 'me', { ...view, lowestVisibleId: '6' }), [
    '6',
    '5',
    '3',
  ])
})
