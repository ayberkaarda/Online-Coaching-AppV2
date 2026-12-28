import assert from 'node:assert/strict'
import { test } from 'node:test'

const { buildTodayTasks, buildWeek, todayTitle } = await import('./today.ts')

const now = new Date(2026, 0, 13, 12, 0) // Tuesday
const noTotals = { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 }
const noTargets = { kcal: null, protein_g: null, carb_g: null, fat_g: null }

test('unknown data adds no task', () => {
  assert.deepEqual(buildTodayTasks({ now }), [])
})

test('food is only due when the coach set a target', () => {
  const ids = (targets: typeof noTargets | null) =>
    buildTodayTasks({ now, targets, totals: noTotals }).map((task) => task.id)
  assert.deepEqual(ids(null), [])
  assert.deepEqual(ids(noTargets), [])
  assert.deepEqual(ids({ ...noTargets, fat_g: 0 } as never), [])
  assert.deepEqual(ids({ ...noTargets, protein_g: 135 } as never), ['meal'])
})

test('the food task says what is left and finishes near the target', () => {
  const targets = { ...noTargets, kcal: 1850, protein_g: 135 } as never
  const [open] = buildTodayTasks({
    now,
    targets,
    totals: { ...noTotals, kcal: 620, protein_g: 42 },
  })
  assert.equal(open?.detail, '1.230 kcal ve 93 g protein kaldı')
  assert.deepEqual(open?.progress, { value: 620, max: 1850 })
  const [done] = buildTodayTasks({ now, targets, totals: { ...noTotals, kcal: 1700 } })
  assert.equal(done?.done, true)
})

test('a form is due after seven days, a sent one waits for the coach', () => {
  const task = (lastForm: { createdAt: string; status: string } | null) =>
    buildTodayTasks({ now, lastForm })[0]
  assert.equal(task(null)?.title, 'İlk formunu gönder')
  const at = (day: number) => new Date(2026, 0, day, 20).toISOString()
  assert.equal(task({ createdAt: at(6), status: 'reviewed' })?.detail, 'Son form 7 gün önce')
  assert.equal(task({ createdAt: at(7), status: 'reviewed' }), undefined)
  assert.equal(task({ createdAt: at(12), status: 'pending' })?.done, true)
})

test('finished tasks move to the end', () => {
  const tasks = buildTodayTasks({
    now,
    lastWeight: { date: '2026-01-13', value: 64.1 },
    unread: { count: 2, text: 'Selam' },
    lastForm: { createdAt: new Date(2026, 0, 12).toISOString(), status: 'pending' },
  })
  assert.deepEqual(
    tasks.map((task) => [task.id, task.done]),
    [
      ['message', false],
      ['form', true],
      ['weight', true],
    ]
  )
  assert.equal(tasks[2]?.title, 'Kilo girildi, 64,1 kg')
})

test('the title never claims work that is not there', () => {
  assert.equal(todayTitle(3, true), 'Bugün 3 işin var')
  assert.equal(todayTitle(0, true), 'Bugün işin kalmadı')
  assert.equal(todayTitle(0, false), 'Bugün işin yok')
})

test('the week shows only days of this week', () => {
  const week = buildWeek(
    [new Date(2026, 0, 12, 23, 50), new Date(2026, 0, 11), new Date(2026, 0, 14)],
    now
  )
  assert.deepEqual(
    week.map((day) => day.state),
    ['done', 'today', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead']
  )
  assert.equal(week[1]?.isToday, true)
})
