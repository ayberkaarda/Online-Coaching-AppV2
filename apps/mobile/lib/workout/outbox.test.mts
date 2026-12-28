// The workout from start to finish through the real outbox: the real queue code on a real
// SQLite (node:sqlite), the real flush engine and the real api-client writers. Only the
// network is replaced; it can be switched off or refuse a plan row.

import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { beforeEach, test } from 'node:test'

const dbStub = `
import { DatabaseSync } from 'node:sqlite'
const db = new DatabaseSync(':memory:')
const api = {
  execSync: (sql) => db.exec(sql),
  runSync: (sql, ...params) => void db.prepare(sql).run(...params),
  getAllSync: (sql, ...params) => db.prepare(sql).all(...params),
  getFirstSync: (sql, ...params) => db.prepare(sql).get(...params) ?? null,
  withTransactionSync: (task) => {
    db.exec('BEGIN')
    try {
      task()
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  },
}
export const getSyncDb = () => api`

const DB_URL = `data:text/javascript,${encodeURIComponent(dbStub)}`

registerHooks({
  resolve: (specifier, context, next) =>
    specifier === './db' || specifier === '../sync/db'
      ? { url: DB_URL, shortCircuit: true }
      : next(specifier, context),
})

const queue = await import('../sync/queue.ts')
const { flushQueue } = await import('../sync/engine.ts')
const store = await import('./activeWorkout.ts')
const { loadActiveWorkout } = await import('./storage.ts')
const api = await import('../../../../packages/api-client/src/api/workout-session.ts')

const db = (await import(DB_URL)).getSyncDb()

// The table of the previous app version, with a workout that was logged but not fully sent.
db.execSync(`CREATE TABLE sync_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT, op TEXT NOT NULL, payload TEXT NOT NULL,
  client_mutation_id TEXT, status TEXT NOT NULL DEFAULT 'pending',
  attempt_count INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);`)
const addOld = (op: string, payload: string, status = 'pending') =>
  db.runSync(
    'INSERT INTO sync_queue (op, payload, status, created_at) VALUES (?, ?, ?, ?);',
    op,
    payload,
    status,
    't'
  )
addOld('create_session', '{"id":"old-1","client_id":"old-client"}', 'synced')
addOld('create_set', '{"client_id":"old-client","session_id":"old-1"}')
addOld('complete_session', '{"id":"old-1"}')
addOld('complete_session', '{"id":"unknown"}')
addOld('complete_session', 'not json')

queue.initQueue()
signIn('client-1')

function signIn(clientId: string | null): void {
  queue.setQueueOwner(clientId)
  store.openWorkouts(clientId)
}

const PLAN = [
  { planExerciseId: 'row-heavy', name: 'Squat', sets: 1, reps: 5, weightKg: 100, videoUrl: null },
  { planExerciseId: 'row-light', name: 'Squat', sets: 1, reps: 12, weightKg: 60, videoUrl: null },
]
const SET = {
  weightKg: 100,
  reps: 5,
  effort: 8,
  scale: 'rpe' as const,
  setType: 'working' as const,
}

interface Call {
  table: string
  op: string
  body?: Record<string, unknown>
  filters: Record<string, unknown>
}
let online = true
/** Answer for a call; `null` accepts it. */
let refuse: (call: Call) => { code: string; message: string } | null = () => null
let calls: Call[] = []
/** Rows that an update, delete or read matches. */
let rowsFor: (call: Call) => unknown[] = () => [{ id: 'row' }]

const supabase = {
  from(table: string) {
    const start = (op: string, body?: Record<string, unknown>) => {
      const call: Call = { table, op, body, filters: {} }
      const send = async () => {
        const error = online ? refuse(call) : { message: 'offline', code: '' }
        if (error) return { data: null, error }
        calls.push(call)
        // `workout_sessions` has the row unless a test hides it; `insert` returns its own.
        return { data: body && op !== 'update' ? body : rowsFor(call), error: null }
      }
      const chain = {
        eq(column: string, value: unknown) {
          call.filters[column] = value
          return chain
        },
        select: () => chain,
        maybeSingle: send,
        then: (ok: (value: unknown) => unknown, fail: (reason: unknown) => unknown) =>
          send().then(ok, fail),
      }
      return chain
    }
    return {
      insert: (body: Record<string, unknown>) => start('insert', body),
      upsert: (body: Record<string, unknown>) => start('upsert', body),
      update: (body: Record<string, unknown>) => start('update', body),
      delete: () => start('delete'),
      select: () => start('select'),
    }
  },
} as never

const flush = () =>
  flushQueue(supabase, {
    owner: queue.queueOwner,
    pendingItems: queue.pendingItems,
    markSynced: queue.markSynced,
    markFailed: queue.markFailed,
    handlers: {
      create_session: (client, payload) => api.insertWorkoutSession(client, payload as never),
      create_set: (client, payload) => api.insertWorkoutSetIdempotent(client, payload as never),
      delete_set: (client, payload) => api.deleteWorkoutSet(client, payload as never),
      complete_session: (client, payload) => api.completeWorkoutSession(client, payload as never),
    },
  })

beforeEach(async () => {
  online = true
  refuse = () => null
  rowsFor = () => [{ id: 'row' }]
  signIn('client-1')
  store.finishWorkout(null)
  await flush()
  calls = []
})

test('offline workout: every planned set keeps its plan row, finishing sets ended_at', async () => {
  online = false
  store.startWorkout('client-1', PLAN)
  store.logSet(SET)
  store.selectExercise('row-light')
  store.logSet({ ...SET, weightKg: 60, reps: 12 })
  store.finishWorkout(7)

  assert.equal(queue.pendingCount(), 4)
  const offline = await flush()
  assert.deepEqual([offline.synced, offline.failed], [0, true])
  assert.equal(queue.pendingCount(), 4, 'nothing is lost while offline')

  online = true
  assert.equal((await flush()).synced, 4)
  assert.equal(queue.pendingCount(), 0)

  const [session, first, second, end] = calls
  assert.deepEqual([session?.table, session?.op], ['workout_sessions', 'upsert'])
  assert.equal(first?.body?.plan_exercise_id, 'row-heavy')
  assert.equal(second?.body?.plan_exercise_id, 'row-light')
  assert.equal(first?.body?.session_id, session?.body?.id)
  assert.equal(end?.table, 'workout_sessions')
  assert.equal(end?.filters.id, session?.body?.id)
  assert.ok(Number.isFinite(Date.parse(String(end?.body?.ended_at))))
  assert.equal(end?.body?.perceived_difficulty, 7)
})

test('a plan row removed by the coach does not block the rest, and the set is kept', async () => {
  store.startWorkout('client-1', PLAN)
  store.logSet(SET)
  store.selectExercise('row-light')
  store.logSet({ ...SET, weightKg: 60 })
  store.finishWorkout(null)
  refuse = (call) =>
    call.body?.plan_exercise_id === 'row-heavy'
      ? {
          code: '23503',
          message:
            'insert or update on table "workout_logs" violates foreign key constraint "workout_logs_plan_exercise_id_fkey"',
        }
      : null

  const result = await flush()
  assert.deepEqual([result.synced, result.failed], [4, false])
  const [, first, second, end] = calls
  assert.deepEqual(
    [first?.body?.exercise_name, first?.body?.plan_exercise_id, first?.body?.weight_kg],
    ['Squat', null, 100]
  )
  assert.equal(second?.body?.plan_exercise_id, 'row-light')
  assert.ok(end?.body?.ended_at, 'finishing still reaches the server')
})

test('other errors keep the item, and everything behind it, in the queue', async () => {
  store.startWorkout('client-1', PLAN)
  store.logSet(SET)
  store.finishWorkout(null)
  for (const error of [
    // A missing session is the same code, but not a missing plan row.
    { code: '23503', message: 'violates foreign key constraint "workout_logs_session_id_fkey"' },
    { code: '42501', message: 'plan_exercise_id baska bir danisanin planina ait' },
  ]) {
    calls = []
    refuse = (call) => (call.table === 'workout_logs' ? error : null)
    const result = await flush()
    assert.equal(result.failed, true)
    assert.equal(
      calls.some((call) => call.table === 'workout_logs'),
      false
    )
    assert.equal(queue.pendingCount(), 2)
  }
})

test('when the second attempt fails too, the set stays queued with its plan row', async () => {
  store.startWorkout('client-1', PLAN)
  store.logSet(SET)
  refuse = (call) =>
    call.table !== 'workout_logs'
      ? null
      : call.body?.plan_exercise_id === null
        ? { code: '', message: 'network' }
        : { code: '23503', message: 'workout_logs: plan_exercise_id cozulemedi' }
  assert.equal((await flush()).failed, true)
  const [item] = queue.pendingItems()
  assert.equal(JSON.parse(item?.payload ?? '{}').plan_exercise_id, 'row-heavy')
})

test('undo deletes the same set after it was created, also offline', async () => {
  online = false
  store.startWorkout('client-1', PLAN)
  store.logSet(SET)
  store.undoLastSet()
  assert.equal(store.getActiveWorkout()?.sets.length, 0)

  online = true
  await flush()
  const [, created, deleted] = calls
  assert.deepEqual([created?.op, deleted?.op], ['insert', 'delete'])
  assert.deepEqual(deleted?.filters, {
    client_id: 'client-1',
    client_mutation_id: created?.body?.client_mutation_id,
  })
})

test('an exercise outside the plan has no plan row', async () => {
  store.startWorkout('client-1', [])
  assert.equal(store.getActiveWorkout()?.source, 'freestyle')
  store.addFreeExercise('  Barfiks ')
  store.addFreeExercise('barfiks')
  assert.equal(store.getActiveWorkout()?.exercises.length, 1)
  store.logSet({ ...SET, weightKg: null, effort: null })
  await flush()
  assert.equal(calls[1]?.body?.plan_exercise_id, null)
  assert.equal(calls[1]?.body?.weight_kg, null)
})

test('the running workout survives a closed app and is cleared when it is finished', () => {
  store.startWorkout('client-1', PLAN)
  store.logSet(SET)
  const saved = loadActiveWorkout('client-1')
  assert.equal(saved?.id, store.getActiveWorkout()?.id)
  assert.equal(saved?.sets.length, 1)
  store.finishWorkout(null)
  assert.equal(loadActiveWorkout('client-1'), null)
})

test('a refused workout does not hold back the next one', async () => {
  store.startWorkout('client-1', PLAN)
  store.logSet(SET)
  store.finishWorkout(null)
  const badSession = JSON.parse(queue.pendingItems()[0]?.payload ?? '{}').id
  store.startWorkout('client-1', PLAN)
  store.logSet({ ...SET, reps: 4 })
  store.finishWorkout(null)
  refuse = (call) =>
    call.table === 'workout_logs' && call.body?.session_id === badSession
      ? { code: '23514', message: 'violates check constraint' }
      : null

  const result = await flush()
  // Sent: the first session row and the whole second workout.
  assert.deepEqual([result.synced, result.failed], [4, true])
  assert.equal(queue.pendingCount(), 2)
  assert.equal(
    calls.some((call) => call.op === 'update' && call.filters.id === badSession),
    false,
    'a workout with an unsent set is not reported as finished'
  )
  refuse = () => null
  assert.equal((await flush()).synced, 2)
})

test('items of another account wait for that account', async () => {
  store.startWorkout('client-1', PLAN)
  store.logSet(SET)
  store.finishWorkout(null)

  queue.setQueueOwner('client-2')
  assert.equal(queue.pendingCount(), 0)
  assert.equal((await flush()).synced, 0)
  queue.setQueueOwner(null)
  assert.equal(queue.pendingCount(), 0)

  queue.setQueueOwner('client-1')
  assert.equal((await flush()).synced, 3)
  assert.ok(calls.every((call) => call.body?.client_id !== 'client-2'))
})

test('a set carries the time it was done, not the time it was sent', async () => {
  online = false
  store.startWorkout('client-1', PLAN)
  store.logSet(SET)
  const before = Date.now()
  online = true
  await flush()
  const doneAt = Date.parse(String(calls[1]?.body?.created_at))
  assert.ok(doneAt <= before && before - doneAt < 5000)
  store.finishWorkout(null)
})

test('items of an older app version go only to the account they can be traced to', () => {
  const old = () => queue.pendingItems().map((item) => [item.op, item.session_id])
  assert.deepEqual(old(), [], 'the signed-in client-1 gets none of them')
  signIn('old-client')
  assert.deepEqual(old(), [
    ['create_set', 'old-1'],
    ['complete_session', 'old-1'],
  ])
  const waiting = db.getAllSync(
    `SELECT payload FROM sync_queue WHERE status = 'pending' AND client_id IS NULL;`
  )
  assert.equal(waiting.length, 2, 'the rest is kept, but belongs to nobody')
})

test('sent items do not stay on the phone, not even those of an older version', async () => {
  const rows = () => db.getAllSync('SELECT id FROM sync_queue;').length
  assert.equal(db.getAllSync(`SELECT id FROM sync_queue WHERE status = 'synced';`).length, 0)
  const before = rows()
  store.startWorkout('client-1', PLAN)
  store.logSet(SET)
  store.finishWorkout(null)
  assert.equal(rows(), before + 3)
  assert.equal((await flush()).synced, 3)
  assert.equal(rows(), before)
})

test('a running workout stays with its client when another one uses the phone', () => {
  store.startWorkout('client-1', PLAN)
  store.logSet(SET)
  const mine = store.getActiveWorkout()?.id

  signIn(null)
  assert.equal(store.getActiveWorkout(), null)
  signIn('client-2')
  assert.equal(store.getActiveWorkout(), null)
  store.startWorkout('client-2', [])
  assert.notEqual(store.getActiveWorkout()?.id, mine)

  signIn('client-1')
  assert.equal(store.getActiveWorkout()?.id, mine)
  assert.equal(store.getActiveWorkout()?.sets.length, 1)
  store.startWorkout('client-1', PLAN)
  assert.equal(store.getActiveWorkout()?.id, mine, 'a running workout is not replaced')
  signIn('client-2')
  store.finishWorkout(null)
})

test('a set or an ending that cannot be queued is not shown as done either', () => {
  store.startWorkout('client-1', PLAN)
  const before = queue.pendingCount()
  db.execSync(
    `CREATE TRIGGER full BEFORE INSERT ON sync_queue BEGIN SELECT RAISE(ABORT, 'disk full'); END;`
  )
  try {
    assert.equal(store.logSet(SET), false)
    assert.equal(store.finishWorkout(null), false)
  } finally {
    db.execSync('DROP TRIGGER full;')
  }
  assert.equal(queue.pendingCount(), before)
  assert.equal(store.getActiveWorkout()?.sets.length, 0)
  assert.equal(loadActiveWorkout('client-1')?.sets.length, 0)
  assert.equal(store.logSet(SET), true)
  assert.equal(loadActiveWorkout('client-1')?.sets.length, 1)
})

test('finishing that changes no row stays in the queue', async () => {
  store.startWorkout('client-1', PLAN)
  store.finishWorkout(null)
  rowsFor = () => []
  const result = await flush()
  assert.deepEqual([result.synced, result.failed], [1, true])
  assert.equal(queue.pendingItems()[0]?.op, 'complete_session')
  rowsFor = () => [{ id: 'row' }]
  assert.equal((await flush()).synced, 1)
})

test('undo of a set that never reached the server is fine, a hidden workout is not', async () => {
  store.startWorkout('client-1', PLAN)
  store.logSet(SET)
  await flush()
  store.undoLastSet()
  rowsFor = () => []
  assert.equal((await flush()).failed, true)
  assert.equal(queue.pendingCount(), 1)
  // The workout is visible and the set is not in it.
  rowsFor = (call) => (call.table === 'workout_sessions' ? [{ id: 'row' }] : [])
  assert.equal((await flush()).synced, 1)
})
