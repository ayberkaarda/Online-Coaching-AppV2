import { describe, expect, it } from 'vitest'

import type { CoachQueueItem } from '@repo/api-client'
import type { FormCheckWithUrls } from '@repo/api-client/hooks/useFormChecks'

import { buildPosePairs } from '@/lib/coach/pose-pairs'
import {
  countByKind,
  describeItem,
  groupQueue,
  itemId,
  nextAfter,
  parseFilter,
  waitingLabel,
} from '@/lib/coach/queue'
import { patchSearch } from '@/lib/url-params'

const NOW = new Date(2026, 0, 12, 9, 0)

function item(overrides: Partial<CoachQueueItem> & { key: string }): CoachQueueItem {
  return {
    kind: 'form',
    clientId: `client-${overrides.key}`,
    clientName: 'Elif Şahin',
    refId: null,
    waitingSince: new Date(2026, 0, 12, 7, 15).toISOString(),
    detail: null,
    itemCount: 1,
    ...overrides,
  }
}

const at = (day: number, hour: number): string => new Date(2026, 0, day, hour).toISOString()

describe('queue rules', () => {
  const items = [
    item({ key: 'today', waitingSince: at(12, 7) }),
    item({ key: 'old', waitingSince: at(6, 10) }),
    // 23:00 yesterday is ten hours ago, but it is still yesterday.
    item({ key: 'yesterday', waitingSince: at(11, 23) }),
    item({ key: 'older', waitingSince: at(3, 10) }),
  ]

  it('groups by calendar day, oldest first', () => {
    const groups = groupQueue(items, [], NOW)
    expect(groups.map((group) => [group.id, group.items.map((i) => i.key)])).toEqual([
      ['old', ['older', 'old']],
      ['yesterday', ['yesterday']],
      ['today', ['today']],
    ])
  })

  it('puts postponed items behind everything, in the order they were put off', () => {
    const groups = groupQueue(items, ['old', 'older'], NOW)
    expect(groups.at(-1)?.id).toBe('later')
    expect(groups.at(-1)?.items.map((i) => i.key)).toEqual(['old', 'older'])
    expect(groups.some((group) => group.id === 'old')).toBe(false)
  })

  it('keeps the id of a conversation when a new message arrives', () => {
    const first = item({ key: 'message:m1', kind: 'message', clientId: 'c1' })
    const second = item({ key: 'message:m2', kind: 'message', clientId: 'c1' })
    expect(itemId(first)).toBe(itemId(second))
    expect(itemId(item({ key: 'form:f1' }))).toBe('form:f1')
  })

  it('opens the following item, and the first one after the last', () => {
    expect(nextAfter(items, 'old')?.key).toBe('yesterday')
    expect(nextAfter(items, 'older')?.key).toBe('today')
    expect(nextAfter(items.slice(0, 1), 'today')).toBeNull()
  })

  it('describes every kind in one line', () => {
    expect(describeItem(item({ key: 'a', detail: '91.5' }), NOW)).toBe('Form check, 91,5 kg')
    expect(describeItem(item({ key: 'a', detail: null }), NOW)).toBe('Form check')
    expect(
      describeItem(item({ key: 'a', kind: 'message', detail: 'Selam', itemCount: 3 }), NOW)
    ).toBe('3 mesaj: “Selam”')
    expect(describeItem(item({ key: 'a', kind: 'message', detail: '' }), NOW)).toBe(
      'Fotoğraf gönderdi'
    )
    expect(describeItem(item({ key: 'a', kind: 'silent', waitingSince: at(6, 10) }), NOW)).toBe(
      '6 gündür kayıt yok'
    )
  })

  it('shows the clock for fresh items and the age for old ones', () => {
    expect(waitingLabel(at(11, 21), NOW)).toBe('21:00')
    expect(waitingLabel(at(6, 10), NOW)).toBe('6 gün')
  })

  it('counts by kind and ignores an unknown filter in the address', () => {
    expect(countByKind([item({ key: 'a' }), item({ key: 'b', kind: 'silent' })])).toEqual({
      form: 1,
      approval: 0,
      message: 0,
      silent: 1,
    })
    expect(parseFilter('approval')).toBe('approval')
    expect(parseFilter('nope')).toBe('all')
    expect(parseFilter(null)).toBe('all')
  })
})

describe('patchSearch', () => {
  it('changes only the given keys and drops the null ones', () => {
    expect(patchSearch('?client=1&tab=workout', { tab: 'nutrition' })).toBe(
      '?client=1&tab=nutrition'
    )
    expect(patchSearch('?client=1', { client: null })).toBe('')
  })
})

describe('buildPosePairs', () => {
  const form = (
    id: string,
    day: number,
    front: string | null,
    back: string | null
  ): FormCheckWithUrls =>
    ({
      id,
      created_at: at(day, 10),
      current_weight: 60 + day,
      front_pose_path: front,
      back_pose_path: back,
      frontPoseSignedUrl: front && `https://signed/${front}`,
      backPoseSignedUrl: back && `https://signed/${back}`,
    }) as unknown as FormCheckWithUrls

  it('compares each angle with the newest older form that has that angle', () => {
    const current = form('now', 11, 'f3', 'b3')
    const pairs = buildPosePairs(
      current,
      [
        form('later', 12, 'f4', 'b4'),
        current,
        form('mid', 8, 'f2', null),
        form('old', 4, 'f1', 'b1'),
      ],
      []
    )
    expect(pairs.map((pair) => [pair.angle, pair.previous?.url])).toEqual([
      ['front', 'https://signed/f2'],
      ['back', 'https://signed/b1'],
    ])
  })

  it('takes the side view from the progress photos and never invents an angle', () => {
    const photo = (angle: string, takenOn: string) => ({
      angle,
      taken_on: takenOn,
      signedUrl: `https://signed/${takenOn}`,
    })
    const pairs = buildPosePairs(form('now', 11, 'f3', null), [], [
      photo('side', '2026-01-04'),
      photo('front', '2026-01-10'),
      photo('side', '2026-01-11'),
    ] as never)
    expect(pairs.map((pair) => pair.angle)).toEqual(['front', 'side'])
    expect(pairs[0]?.previous).toBeNull()
    expect(pairs[1]?.current.date).toBe('2026-01-11')
    expect(pairs[1]?.previous?.date).toBe('2026-01-04')
  })
})
