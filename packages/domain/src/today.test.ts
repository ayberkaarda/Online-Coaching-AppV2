import { expect, test } from 'vitest'

import { buildTodayTasks, buildWeek, todayTitle } from './today'

const now = new Date(2026, 0, 13, 12, 0) // Tuesday
const noTotals = { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 }
const noTargets = { kcal: null, protein_g: null, carb_g: null, fat_g: null }

test('unknown data adds no task', () => {
  expect(buildTodayTasks({ now })).toEqual([])
})

test('food is only due when the coach set a target', () => {
  const ids = (targets: typeof noTargets | null) =>
    buildTodayTasks({ now, targets, totals: noTotals }).map((task) => task.id)
  expect(ids(null)).toEqual([])
  expect(ids(noTargets)).toEqual([])
  expect(ids({ ...noTargets, fat_g: 0 } as never)).toEqual([])
  expect(ids({ ...noTargets, protein_g: 135 } as never)).toEqual(['meal'])
})

test('the food task says what is left and finishes near the target', () => {
  const targets = { ...noTargets, kcal: 1850, protein_g: 135 } as never
  const [open] = buildTodayTasks({
    now,
    targets,
    totals: { ...noTotals, kcal: 620, protein_g: 42 },
  })
  expect(open?.detail).toBe('1.230 kcal ve 93 g protein kaldı')
  expect(open?.progress).toEqual({ value: 620, max: 1850 })
  const [done] = buildTodayTasks({ now, targets, totals: { ...noTotals, kcal: 1700 } })
  expect(done?.done).toBe(true)
})

test('a form is due after seven days, a sent one waits for the coach', () => {
  const task = (lastForm: { createdAt: string; status: string } | null) =>
    buildTodayTasks({ now, lastForm })[0]
  expect(task(null)?.title).toBe('İlk formunu gönder')
  const at = (day: number) => new Date(2026, 0, day, 20).toISOString()
  expect(task({ createdAt: at(6), status: 'reviewed' })?.detail).toBe('Son form 7 gün önce')
  expect(task({ createdAt: at(7), status: 'reviewed' })).toBeUndefined()
  expect(task({ createdAt: at(12), status: 'pending' })?.done).toBe(true)
})

test('finished tasks move to the end', () => {
  const tasks = buildTodayTasks({
    now,
    lastWeight: { date: '2026-01-13', value: 64.1 },
    unread: { count: 2, text: 'Selam' },
    lastForm: { createdAt: new Date(2026, 0, 12).toISOString(), status: 'pending' },
  })
  expect(tasks.map((task) => [task.id, task.done])).toEqual([
    ['message', false],
    ['form', true],
    ['weight', true],
  ])
  expect(tasks[2]?.title).toBe('Kilo girildi, 64,1 kg')
})

test('a macro that is already reached is not listed as left', () => {
  const targets = { ...noTargets, kcal: 2000, protein_g: 100 }
  const [task] = buildTodayTasks({
    now,
    targets,
    totals: { ...noTotals, kcal: 900, protein_g: 120 },
  })
  expect(task?.detail).toBe('1.100 kcal kaldı')
})

test('one message has no count, a photo without text has no detail', () => {
  expect(buildTodayTasks({ now, unread: { count: 0, text: null } })).toEqual([])
  const [task] = buildTodayTasks({ now, unread: { count: 1, text: null } })
  expect(task).toEqual({
    id: 'message',
    done: false,
    title: 'Koçundan mesaj var',
    detail: undefined,
  })
})

test('weight is due every day and says when it was last entered', () => {
  const detail = (lastWeight: { date: string; value: number } | null) =>
    buildTodayTasks({ now, lastWeight })[0]?.detail
  expect(detail(null)).toBe('Bu ay ölçüm yok')
  expect(detail({ date: '2026-01-12', value: 64.35 })).toBe('Son ölçüm 64,4 kg, dün')
})

test('the title never claims work that is not there', () => {
  expect(todayTitle(3, true)).toBe('Bugün 3 işin var')
  expect(todayTitle(0, true)).toBe('Bugün işin kalmadı')
  expect(todayTitle(0, false)).toBe('Bugün işin yok')
})

test('the week shows only days of this week', () => {
  const week = buildWeek(
    [new Date(2026, 0, 12, 23, 50), new Date(2026, 0, 11), new Date(2026, 0, 14)],
    now
  )
  expect(week.map((day) => day.state)).toEqual([
    'done',
    'today',
    'ahead',
    'ahead',
    'ahead',
    'ahead',
    'ahead',
  ])
  expect(week[1]?.isToday).toBe(true)
  // A finished today keeps its marker, a day without an entry before it was missed.
  const today = buildWeek([now], now)
  expect(today.slice(0, 2).map((day) => [day.state, day.isToday])).toEqual([
    ['missed', false],
    ['done', true],
  ])
})
