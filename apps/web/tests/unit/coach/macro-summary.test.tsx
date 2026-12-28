import { act } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { useNutritionLogs, useNutritionTargets } from '@repo/api-client'

import { MacroSummary } from '@/components/nutrition/MacroSummary'

import { renderWithProviders, screen } from '../test-utils'

vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useNutritionLogs: vi.fn(),
  useNutritionTargets: vi.fn(),
}))

afterEach(() => {
  vi.useRealTimers()
})

it('starts over at midnight in a tab that stays open', () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 20, 23, 59, 30) })
  const loaded = { isLoading: false, isError: false, error: null, refetch: vi.fn() }
  const log = { id: '1', log_date: '2026-12-20', kcal: 740, protein_g: 0, carb_g: 0, fat_g: 0 }
  vi.mocked(useNutritionLogs).mockReturnValue({ ...loaded, data: [log] } as never)
  vi.mocked(useNutritionTargets).mockReturnValue({
    ...loaded,
    data: { kcal: 2000, protein_g: null, carb_g: null, fat_g: null },
  } as never)

  renderWithProviders(<MacroSummary clientId="c1" />)
  expect(screen.getAllByText(/740/).length).toBeGreaterThan(0)
  act(() => void vi.advanceTimersByTime(60_000))
  expect(screen.queryByText(/740/)).toBeNull()
})
