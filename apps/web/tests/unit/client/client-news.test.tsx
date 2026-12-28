// The client's notifications.

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useMarkNotificationRead, useNotifications } from '@repo/api-client'
import type { Notification } from '@repo/types'

import { ClientNews } from '@/components/client/news/ClientNews'

import { renderWithProviders, screen, userEvent } from '../test-utils'

vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useMarkNotificationRead: vi.fn(),
  useNotifications: vi.fn(),
}))

const NOW = new Date('2026-08-12T12:00:00.000Z')
const mutate = vi.fn()

const item = (overrides: Partial<Notification>): Notification => ({
  id: 'n-1',
  client_id: 'client-1',
  title: 'Başlık',
  message: 'Bir mesaj',
  is_read: true,
  created_at: '2026-08-10T12:00:00.000Z',
  ...overrides,
})

function setup(recent: Notification[], unread: Notification[] = []): void {
  vi.mocked(useMarkNotificationRead).mockReturnValue({
    mutate,
    isPending: false,
  } as unknown as ReturnType<typeof useMarkNotificationRead>)
  vi.mocked(useNotifications).mockImplementation(
    (_id, options) =>
      ({
        data: options?.unreadOnly ? unread : recent,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      }) as unknown as ReturnType<typeof useNotifications>
  )
  renderWithProviders(<ClientNews clientId="client-1" now={NOW} />)
}

beforeEach(() => {
  mutate.mockReset()
})

describe('client notifications', () => {
  it('says when there is nothing', () => {
    setup([])
    expect(screen.getByText('Son 30 günde bildirim yok')).toBeInTheDocument()
  })

  it('shows every message with its title and day, and no title element without a title', () => {
    setup([
      item({ id: 'n-1', title: 'Önemli duyuru', message: 'Detaylar' }),
      item({ id: 'n-2', title: null, message: 'Başlıksız mesaj' }),
    ])
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Önemli duyuru' })).toBeInTheDocument()
    expect(screen.getByText('Detaylar')).toBeInTheDocument()
    expect(screen.getByText('Başlıksız mesaj')).toBeInTheDocument()
    expect(screen.getAllByText(/^10 Ağustos/)).toHaveLength(2)
  })

  it('adds older unread ones without showing any twice', () => {
    const shared = item({ id: 'n-1', message: 'Yeni ve okunmamış', is_read: false })
    setup(
      [shared],
      [
        shared,
        item({
          id: 'n-9',
          message: 'Eski ve okunmamış',
          is_read: false,
          created_at: '2026-05-01T12:00:00.000Z',
        }),
      ]
    )
    expect(screen.getAllByText('Yeni ve okunmamış')).toHaveLength(1)
    expect(screen.getByText('Eski ve okunmamış')).toBeInTheDocument()
  })

  it('marks one as read', async () => {
    setup([item({ id: 'n-1', title: 'Yeni plan', is_read: false })])
    await userEvent.click(screen.getByRole('button', { name: 'Yeni plan, okundu işaretle' }))
    expect(mutate).toHaveBeenCalledWith({ id: 'n-1', userId: 'client-1' })
  })
})
