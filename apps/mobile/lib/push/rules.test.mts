import assert from 'node:assert/strict'
import { test } from 'node:test'

const { pushRoute, signOutInOrder } = await import('./rules.ts')

test('a notification opens only known screens', () => {
  assert.equal(pushRoute({ url: '/chat' }, 'client', 'me'), '/chat')
  assert.equal(pushRoute({ url: '/chat', user_id: 'me' }, 'client', 'me'), '/chat')
  assert.equal(pushRoute({ url: '/chat' }, 'coach', 'me'), '/')
  for (const url of ['/', 'https://example.com', '/client/1', undefined, 5]) {
    assert.equal(pushRoute({ url }, 'client', 'me'), '/')
  }
  assert.equal(pushRoute(undefined, 'client', 'me'), '/')
  assert.equal(pushRoute(null, 'client', 'me'), '/')
})

test('a notification for another account opens nothing', () => {
  assert.equal(pushRoute({ url: '/chat', user_id: 'other' }, 'client', 'me'), null)
  assert.equal(pushRoute({ url: '/', user_id: 'other' }, 'coach', 'me'), null)
})

test('the token is removed before the session ends', async () => {
  const steps: string[] = []
  await signOutInOrder(
    async () => {
      await new Promise((resolve) => setTimeout(resolve, 5))
      steps.push('token')
    },
    async () => {
      steps.push('session')
    }
  )
  assert.deepEqual(steps, ['token', 'session'])
})

test('a failing or hanging removal does not hold the sign-out', async () => {
  let ended = 0
  const end = async () => {
    ended += 1
  }
  await signOutInOrder(() => Promise.reject(new Error('offline')), end)
  await signOutInOrder(() => new Promise(() => undefined), end, 10)
  assert.equal(ended, 2)
})
