import { describe, expect, it } from 'vitest'

import type { CoachQueueItem } from '@repo/api-client/hooks/useCoachQueue'
import type { Notification, Profile } from '@repo/types'

import { describeCheckin, isCheckinLate } from '@/lib/coach/checkin'
import { parseTab, visibleTabs } from '@/lib/coach/client-tabs'
import { buildClientRows, filterClientRows, nameOf } from '@/lib/coach/clients'
import { buildWeightPoints, weightChange } from '@/lib/coach/progress'
import { groupSentNotifications } from '@/lib/coach/sent-notifications'

const NOW = new Date(2026, 11, 28, 12)

function profile(id: string, full_name: string | null, patch: Partial<Profile> = {}): Profile {
  return {
    id,
    full_name,
    email: `${id}@example.com`,
    role: 'client',
    is_active: true,
    current_streak: 3,
    ...patch,
  } as Profile
}

const queueItem = (clientId: string, kind: CoachQueueItem['kind']): CoachQueueItem =>
  ({ clientId, kind, key: `${kind}:${clientId}` }) as CoachQueueItem

describe('client list', () => {
  const profiles = [
    profile('c', 'Zeynep Ak'),
    profile('i', 'İrem Doğan', { current_streak: 0 }),
    profile('p', 'Ahmet Pasif', { is_active: false, current_streak: 0 }),
    profile('coach', 'Koç', { role: 'coach' }),
    profile('n', '  '),
  ]
  const rows = buildClientRows(profiles, [
    queueItem('c', 'form'),
    queueItem('c', 'message'),
    queueItem('c', 'form'),
  ])

  it('leaves the coach out, sorts by Turkish name and puts inactive clients last', () => {
    expect(rows.map((row) => row.profile.id)).toEqual(['i', 'n', 'c', 'p'])
  })

  it('lists each kind of waiting work once', () => {
    expect(rows.find((row) => row.profile.id === 'c')?.waiting).toEqual(['form', 'message'])
  })

  it('falls back to the e-mail for a blank name', () => {
    expect(nameOf(profile('n', '  '))).toBe('n@example.com')
  })

  it('finds a dotted capital with a lowercase search', () => {
    expect(filterClientRows(rows, 'all', ' irem ').map((row) => row.profile.id)).toEqual(['i'])
  })

  it('filters by open work and by a lost streak, never counting inactive clients', () => {
    expect(filterClientRows(rows, 'waiting', '').map((row) => row.profile.id)).toEqual(['c'])
    expect(filterClientRows(rows, 'streak-lost', '').map((row) => row.profile.id)).toEqual(['i'])
  })
})

describe('client tabs', () => {
  it('drops the chat tab where the chat has its own column', () => {
    expect(visibleTabs(true).some((tab) => tab.key === 'messages')).toBe(false)
    expect(parseTab('messages', true)).toBe('overview')
    expect(parseTab('messages', false)).toBe('messages')
  })

  it('opens the overview for a missing or unknown tab', () => {
    expect(parseTab(null, false)).toBe('overview')
    expect(parseTab('nope', false)).toBe('overview')
  })
})

describe('weight over time', () => {
  const points = buildWeightPoints([
    { entry_date: '2026-12-20', weight_kg: 64 },
    { entry_date: '2026-12-22', weight_kg: null },
    { entry_date: '2026-10-01', weight_kg: 70 },
    { entry_date: '2026-12-01', weight_kg: 66 },
  ])

  it('keeps only measured days, oldest first', () => {
    expect(points.map((point) => point.kg)).toEqual([70, 66, 64])
  })

  it('compares inside the window and needs two measurements', () => {
    expect(weightChange(points, '2026-12-28')).toBe(-2)
    expect(weightChange(points, '2026-12-28', 10)).toBeNull()
  })
})

describe('last form', () => {
  it('is late after a week, or when there never was one', () => {
    expect(isCheckinLate('2026-12-21T08:00:00', NOW)).toBe(false)
    expect(isCheckinLate('2026-12-20T23:00:00', NOW)).toBe(true)
    expect(isCheckinLate(undefined, NOW)).toBe(true)
  })

  it('says so in words', () => {
    expect(describeCheckin(undefined, NOW)).toBe('Hiç form göndermedi')
    expect(describeCheckin('2026-12-10T08:00:00', NOW)).toBe('Son form 10 Aralık, gecikti')
  })
})

describe('sent notifications', () => {
  const row = (id: string, patch: Partial<Notification>): Notification =>
    ({
      id,
      client_id: id,
      title: 'Bayram',
      message: 'Program kayıyor.',
      created_at: '2026-12-26T10:00:00Z',
      is_read: false,
      ...patch,
    }) as Notification

  it('shows a broadcast once with its readers', () => {
    const groups = groupSentNotifications([
      row('a', { is_read: true }),
      row('b', {}),
      row('c', { message: 'Sadece sana.' }),
      row('d', { created_at: '2026-12-20T10:00:00Z' }),
    ])
    expect(groups.map((group) => [group.clientIds, group.readCount])).toEqual([
      [['a', 'b'], 1],
      [['c'], 0],
      [['d'], 0],
    ])
  })
})
