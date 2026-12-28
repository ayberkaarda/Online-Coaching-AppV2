// The daily report: numbers go out as numbers, and a report that was already sent is changed
// instead of being started again.

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useCreateDailyLog, useDailyLogs } from '@repo/api-client'
import { todayIsoDate } from '@repo/api-client/date'
import type { DailyLog } from '@repo/types'

import { ClientDaily } from '@/components/client/daily/ClientDaily'

import { renderWithProviders, screen, userEvent, waitFor, within } from '../test-utils'

vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useCreateDailyLog: vi.fn(),
  useDailyLogs: vi.fn(),
}))
vi.mock('@/lib/activity/emit', () => ({ recordActivityEvent: vi.fn() }))

const mutate = vi.fn()

function setup(data: DailyLog[] | undefined, query: Record<string, unknown> = {}): void {
  vi.mocked(useDailyLogs).mockReturnValue({
    data,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn().mockResolvedValue({ data, isError: false }),
    ...query,
  } as unknown as ReturnType<typeof useDailyLogs>)
  vi.mocked(useCreateDailyLog).mockReturnValue({
    mutate,
    isPending: false,
  } as unknown as ReturnType<typeof useCreateDailyLog>)
  renderWithProviders(<ClientDaily clientId="client-1" now={new Date()} />)
}

const report = (overrides: Partial<DailyLog> = {}): DailyLog => ({
  id: 'log-1',
  client_id: 'client-1',
  log_date: todayIsoDate(),
  water_lt: 3,
  sodium_mg: 2000,
  macros: { protein: 150, carb: 200, fat: 60 },
  created_at: new Date().toISOString(),
  ...overrides,
})

beforeEach(() => {
  mutate.mockReset()
})

describe('daily report', () => {
  it('sends the values as numbers under the local day, comma included', async () => {
    setup([])
    await userEvent.type(screen.getByLabelText('Su (litre)'), '2,5')
    await userEvent.type(screen.getByLabelText('Sodyum (mg)'), '2000')
    await userEvent.type(screen.getByLabelText('Protein (g)'), '150')
    await userEvent.type(screen.getByLabelText('Karbonhidrat (g)'), '200')
    await userEvent.type(screen.getByLabelText('Yağ (g)'), '60')
    await userEvent.click(screen.getByRole('button', { name: 'Raporu gönder' }))

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1))
    expect(mutate).toHaveBeenCalledWith(
      {
        clientId: 'client-1',
        water_lt: 2.5,
        sodium_mg: 2000,
        macros: { protein: 150, carb: 200, fat: 60 },
        log_date: todayIsoDate(),
      },
      expect.anything()
    )
  })

  it('reads "2.000" mg as two thousand, the way the report prints it', async () => {
    setup([report({ sodium_mg: 1500 })])
    const sodium = screen.getByLabelText('Sodyum (mg)')
    await userEvent.clear(sodium)
    await userEvent.type(sodium, '2.000')
    await userEvent.click(screen.getByRole('button', { name: 'Raporu güncelle' }))
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1))
    expect(mutate.mock.calls[0]?.[0]).toMatchObject({ sodium_mg: 2000, water_lt: 3 })
  })

  it('refuses an impossible amount and says why', async () => {
    setup([])
    await userEvent.type(screen.getByLabelText('Su (litre)'), '25')
    await userEvent.click(screen.getByRole('button', { name: 'Raporu gönder' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Su miktarı en fazla 20 litre olabilir.'
    )
    expect(mutate).not.toHaveBeenCalled()
  })

  it("opens with today's report when there is one, and changes only what is typed", async () => {
    setup([report()])
    const water = screen.getByLabelText('Su (litre)')
    await waitFor(() => expect(water).toHaveValue('3'))
    await userEvent.clear(water)
    await userEvent.type(water, '3,5')
    await userEvent.click(screen.getByRole('button', { name: 'Raporu güncelle' }))

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1))
    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        water_lt: 3.5,
        sodium_mg: 2000,
        macros: { protein: 150, carb: 200, fat: 60 },
      }),
      expect.anything()
    )
  })

  it.each([
    ['the report was not read yet and is there after all', undefined, [report()], false],
    ['another device changed it', [report()], [report({ sodium_mg: 900 })], false],
    ['the day cannot be read', [], undefined, true],
  ])('sends nothing when %s', async (_case, shown, latest, isError) => {
    const refetch = vi.fn().mockResolvedValue({ data: latest, isError })
    setup(shown, { refetch })
    const water = screen.getByLabelText('Su (litre)')
    await userEvent.clear(water)
    await userEvent.type(water, '1')
    await userEvent.click(screen.getByRole('button', { name: /^Raporu/ }))
    await waitFor(() => expect(refetch).toHaveBeenCalledOnce())
    await waitFor(() => expect(screen.getByRole('button', { name: /^Raporu/ })).toBeEnabled())
    expect(mutate).not.toHaveBeenCalled()
  })

  it('starts empty when the last report is from another day', () => {
    setup([report({ log_date: '2026-01-02' })])
    expect(screen.getByLabelText('Su (litre)')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Raporu gönder' })).toBeInTheDocument()
  })

  it('lists the sent reports, or says that there are none', () => {
    setup([report()])
    const table = screen.getByRole('table')
    expect(within(table).getByText('2.000 mg')).toBeInTheDocument()
    expect(within(table).getByText('150 g')).toBeInTheDocument()
  })

  it('shows the empty and the waiting state', () => {
    setup([])
    expect(screen.getByText('Henüz rapor göndermedin.')).toBeInTheDocument()
  })

  it('keeps the form usable while the history loads', () => {
    setup(undefined, { isLoading: true })
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Raporu gönder' })).toBeEnabled()
  })
})
