import assert from 'node:assert/strict'
import { test } from 'node:test'

const { groupQueue, pickApproval, queueDetail, queueTarget, queueTime } = await import('./queue.ts')

type Item = Parameters<typeof queueDetail>[0]

const now = new Date(2026, 0, 13, 9, 0)
const item = (over: Partial<Item>): Item => ({
  key: 'form:1',
  kind: 'form',
  clientId: 'c',
  clientName: 'Elif Şahin',
  refId: '1',
  waitingSince: new Date(2026, 0, 13, 7, 15).toISOString(),
  detail: null,
  itemCount: 1,
  ...over,
})

test('groups by calendar day, oldest first, without empty headings', () => {
  const groups = groupQueue(
    [
      item({ key: 'today' }),
      item({ key: 'late-yesterday', waitingSince: new Date(2026, 0, 12, 23, 50).toISOString() }),
      item({ key: 'old', waitingSince: new Date(2026, 0, 9, 8, 0).toISOString() }),
      item({ key: 'older', waitingSince: new Date(2026, 0, 2, 8, 0).toISOString() }),
    ],
    now
  )
  assert.deepEqual(
    groups.map((group) => [group.title, group.items.map((entry) => entry.key)]),
    [
      ['2 gün ve daha eski', ['older', 'old']],
      ['Dün', ['late-yesterday']],
      ['Bugün', ['today']],
    ]
  )
  assert.deepEqual(groupQueue([], now), [])
})

test('says what waits in plain words', () => {
  assert.equal(queueDetail(item({ detail: '64.2' }), now), 'Form, 64,2 kg')
  assert.equal(queueDetail(item({ detail: null }), now), 'Form')
  assert.equal(
    queueDetail(item({ kind: 'message', detail: ' Yulaf? ', itemCount: 3 }), now),
    '3 mesaj: “Yulaf?”'
  )
  assert.equal(queueDetail(item({ kind: 'message', detail: '' }), now), 'Fotoğraf gönderdi')
  const quiet = item({ kind: 'silent', waitingSince: new Date(2026, 0, 7, 20, 0).toISOString() })
  assert.equal(queueDetail(quiet, now), '6 gündür kayıt yok')
  assert.equal(queueTime(quiet, now), '6 gün')
  assert.equal(queueTime(item({}), now), '07.15')
})

test('an approval opens by its own id, not the newest one of the client', () => {
  const older = item({ kind: 'approval', refId: 'old' })
  assert.deepEqual(queueTarget(older), { id: 'c', section: 'approval', approval: 'old' })
  assert.deepEqual(queueTarget(item({ kind: 'form' })), { id: 'c', section: 'form' })

  const waiting = [{ id: 'new' }, { id: 'old' }]
  assert.equal(pickApproval(waiting, 'old')?.id, 'old')
  assert.equal(pickApproval(waiting, 'approved-meanwhile'), undefined)
  assert.equal(pickApproval(waiting, undefined)?.id, 'new')
})
