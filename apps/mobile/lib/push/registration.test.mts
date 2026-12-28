import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

const { createPushRegistration } = await import('./registration.ts')

// The server side: one row per token, removable by its owner only. `session` is who is signed
// in, as for the real client, which sends with the session of that moment.
let session: string | null
let rows: Map<string, string>
let stored: Map<string, string>
let retired: number
/** Set to hold the next registration until `release` is called. */
let hold: Promise<void> | null
let release: () => void
let online: boolean

const LIMITS = { callMs: 500, forgetMs: 20 }
const make = () =>
  createPushRegistration<null>(
    {
      storage: {
        get: async (key) => stored.get(key) ?? null,
        set: async (key, value) => void stored.set(key, value),
        remove: async (key) => void stored.delete(key),
      },
      createToken: async () => 'T',
      retire: async () => {
        retired += 1
      },
      async register(_client, token) {
        const user = session
        const waiting = hold
        hold = null
        await waiting
        if (!online || !user) throw new Error('refused')
        rows.set(token, user)
      },
      async remove(_client, token) {
        if (!online) throw new Error('offline')
        if (!session || rows.get(token) !== session) return false
        return rows.delete(token)
      },
    },
    LIMITS
  )
const holdNext = () => {
  hold = new Promise((resolve) => {
    release = resolve
  })
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

beforeEach(() => {
  session = 'a'
  rows = new Map()
  stored = new Map()
  retired = 0
  hold = null
  online = true
})

test('registers, and forgets with nothing left on the phone or the server', async () => {
  const push = make()
  await push.register(null)
  assert.equal(rows.get('T'), 'a')
  await push.forget(null)
  assert.equal(rows.size, 0)
  assert.equal(stored.size, 0)
  assert.equal(retired, 0)
})

test('a registration that is on its way is undone by the sign-out', async () => {
  const push = make()
  holdNext()
  const registering = push.register(null)
  await pause(2)
  const forgetting = push.forget(null)
  release()
  await Promise.all([registering, forgetting])
  assert.equal(rows.size, 0)
  assert.equal(stored.size, 0)
})

test('a registration that arrives after the session ended is removed by the next one', async () => {
  const push = make()
  holdNext()
  const registering = push.register(null)
  await pause(2)
  await push.forget(null)
  assert.equal(retired, 1, 'the phone gives the token up at once')
  session = null
  release()
  await registering
  await pause(5)
  assert.equal(rows.get('T'), 'a', 'the late row exists')

  // Another person signs in and has notifications turned off.
  session = 'b'
  await push.cleanUp(null)
  assert.equal(rows.size, 0)
  assert.equal(stored.size, 0)
})

test('offline: the token is let go locally and removed after a restart', async () => {
  await make().register(null)
  online = false
  await make().forget(null)
  assert.equal(stored.has('push.token'), false)
  assert.equal(retired, 1)
  await assert.rejects(make().cleanUp(null))

  online = true
  session = 'b'
  await make().register(null)
  assert.equal(rows.get('T'), 'b', 'the token now belongs to whoever is signed in')
  assert.deepEqual([...stored.keys()], ['push.token'])
})

test('a registration queued before the sign-out does not run after it', async () => {
  const push = make()
  const registering = push.register(null)
  const forgetting = push.forget(null)
  session = 'b'
  await Promise.all([registering, forgetting])
  assert.equal(rows.size, 0)
})

test('a server that never answers does not block the next account', async () => {
  const push = make()
  holdNext()
  const registering = push.register(null).catch(() => 'timeout')
  await pause(2)
  const started = Date.now()
  await push.forget(null)
  assert.ok(Date.now() - started < LIMITS.callMs / 2)
  session = 'b'
  await push.register(null)
  assert.equal(await registering, 'timeout')
  assert.equal(rows.get('T'), 'b')
})
