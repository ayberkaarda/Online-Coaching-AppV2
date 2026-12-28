// Data access that the mobile app added to the shared hooks: a weight-only save, the calendar
// day of a form weight, and marking single messages as read.

import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { latestEntryDate, todayIsoDate, turkeyIsoDate } from '@repo/api-client/date'
import { useMarkConversationRead } from '@repo/api-client/hooks/useMessages'
import {
  buildTrendSeries,
  useSaveWeight,
  type ProgressEntry,
} from '@repo/api-client/hooks/useProgressEntries'
import { queryKeys } from '@repo/api-client/query/keys'

import { asSupabaseClient, createHookWrapper } from './test-utils'

const ORIGINAL_TZ = process.env.TZ

function clockAt(instant: string, timeZone: string): void {
  process.env.TZ = timeZone
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(instant))
}

afterEach(() => {
  vi.useRealTimers()
  process.env.TZ = ORIGINAL_TZ
})

describe('useSaveWeight', () => {
  it('sends the weight and nothing else, so other measurements of the day survive', async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null })
    const { Wrapper } = createHookWrapper({
      supabaseClient: asSupabaseClient({ from: () => ({ upsert }) }),
    })
    const { result } = renderHook(() => useSaveWeight(), { wrapper: Wrapper })
    await act(() =>
      result.current.mutateAsync({ clientId: 'c', entryDate: '2026-08-17', weightKg: 82.4 })
    )
    expect(upsert).toHaveBeenCalledWith(
      { client_id: 'c', entry_date: '2026-08-17', weight_kg: 82.4 },
      { onConflict: 'client_id,entry_date' }
    )
  })
})

describe('the day of a form weight', () => {
  const entry = (date: string, weight: number) =>
    ({ entry_date: date, weight_kg: weight }) as ProgressEntry

  it('is read on a phone that is behind Türkiye', () => {
    clockAt('2026-08-17T22:00:00Z', 'UTC')
    expect(todayIsoDate()).toBe('2026-08-17')
    expect(turkeyIsoDate()).toBe('2026-08-18')
    expect(latestEntryDate()).toBe('2026-08-18')

    const trend = buildTrendSeries([entry('2026-08-18', 81)], { rangeDays: 7 })
    expect(trend.end).toBe('2026-08-18')
    expect(trend.points).toHaveLength(7)
    expect(trend.points.at(-1)?.weight_kg).toBe(81)
  })

  it('does not move the range when there is no such row', () => {
    clockAt('2026-08-17T22:00:00Z', 'UTC')
    expect(buildTrendSeries([entry('2026-08-17', 80)], { rangeDays: 7 }).end).toBe('2026-08-17')
    // A row further in the future is still left out.
    expect(buildTrendSeries([entry('2026-08-25', 80)], { rangeDays: 7 }).measuredDays).toBe(0)
  })

  it('is the local day in Türkiye and east of it', () => {
    clockAt('2026-08-17T22:00:00Z', 'Europe/Istanbul')
    expect(latestEntryDate()).toBe(todayIsoDate())
    vi.useRealTimers()
    clockAt('2026-08-17T18:00:00Z', 'Asia/Tokyo')
    expect(latestEntryDate()).toBe('2026-08-18')
  })
})

describe('useMarkConversationRead', () => {
  function setup() {
    const filters: unknown[][] = []
    const from = () => {
      const chain: Record<string, unknown> = {
        select: async () => ({ data: [{ id: 'x' }], error: null }),
      }
      for (const method of ['update', 'eq', 'is', 'in']) {
        chain[method] = (...args: unknown[]) => {
          filters.push([method, ...args])
          return chain
        }
      }
      return chain
    }
    const session = { user: { id: 'me' } }
    const { Wrapper, queryClient } = createHookWrapper({
      supabaseClient: asSupabaseClient({
        from,
        auth: {
          getSession: async () => ({ data: { session }, error: null }),
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
        },
      }),
    })
    queryClient.setQueryData(queryKeys.session(), session)
    const { result } = renderHook(() => useMarkConversationRead('client'), { wrapper: Wrapper })
    return { result, filters, batches: () => filters.filter(([method]) => method === 'in') }
  }

  it('marks only the given messages, in batches', async () => {
    const { result, batches } = setup()
    const ids = Array.from({ length: 150 }, (_, index) => `m${index}`)
    await act(() => result.current.mutateAsync(ids))
    expect(batches().map(([, column, values]) => [column, (values as string[]).length])).toEqual([
      ['id', 100],
      ['id', 50],
    ])
  })

  it('still marks the whole conversation without ids', async () => {
    const { result, batches } = setup()
    await act(() => result.current.mutateAsync())
    expect(batches()).toEqual([])
  })

  it('marks messages of the conversation that is named with them', async () => {
    const { result, filters } = setup()
    await act(() => result.current.mutateAsync({ clientId: 'other', ids: ['m1'] }))
    expect(filters).toContainEqual(['eq', 'client_id', 'other'])
    expect(filters).toContainEqual(['in', 'id', ['m1']])
  })
})
