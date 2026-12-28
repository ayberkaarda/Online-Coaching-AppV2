// The client page without its tab contents: who is open, and that it is kept in the URL.

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useCoachQueue, useProfiles, useSession } from '@repo/api-client'

import { ClientsScreen } from '@/components/client-page/ClientsScreen'

import { renderWithProviders, screen, userEvent } from '../test-utils'

vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useCoachQueue: vi.fn(),
  useProfiles: vi.fn(),
  useSession: vi.fn(),
}))

vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react')
  const subscribe = (notify: () => void): (() => void) => {
    const push = window.history.pushState.bind(window.history)
    window.history.pushState = (...args) => {
      push(...args)
      notify()
    }
    window.addEventListener('popstate', notify)
    return () => {
      window.history.pushState = push
      window.removeEventListener('popstate', notify)
    }
  }
  return {
    useSearchParams: () =>
      new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
  }
})

vi.mock('@/lib/activity/emit', () => ({ recordTabView: vi.fn() }))
vi.mock('@/components/client-page/ClientHeader', () => ({
  ClientHeader: ({ profile }: { profile: { full_name: string } }) => <h1>{profile.full_name}</h1>,
}))
vi.mock('@/components/client-page/OverviewTab', () => ({ OverviewTab: () => <p>özet içeriği</p> }))
vi.mock('@/components/client-page/DailyReportsTab', () => ({
  DailyReportsTab: () => <p>günlük içeriği</p>,
}))

const client = (id: string, full_name: string): object => ({
  id,
  full_name,
  email: `${id}@example.com`,
  role: 'client',
  is_active: true,
  current_streak: 1,
})

beforeEach(() => {
  window.history.replaceState(null, '', '/clients')
  vi.mocked(useSession).mockReturnValue({
    data: { user: { id: 'coach' } },
  } as unknown as ReturnType<typeof useSession>)
  vi.mocked(useCoachQueue).mockReturnValue({ data: [] } as unknown as ReturnType<
    typeof useCoachQueue
  >)
  vi.mocked(useProfiles).mockReturnValue({
    data: [client('a', 'Ahmet Yılmaz'), client('e', 'Elif Demir')],
    isLoading: false,
    isError: false,
    isSuccess: true,
    error: null,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useProfiles>)
})

describe('client page', () => {
  it('asks for a client and shows no section content until one is chosen', () => {
    renderWithProviders(<ClientsScreen />)
    expect(screen.getByText('Soldaki listeden bir danışan seç.')).toBeInTheDocument()
    expect(screen.queryByRole('tabpanel')).not.toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })

  it('narrows the list while typing and opens the chosen client in the URL', async () => {
    renderWithProviders(<ClientsScreen />)
    await userEvent.type(screen.getByLabelText('Danışan ara'), 'elif')
    expect(screen.queryByRole('button', { name: 'Ahmet Yılmaz' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Elif Demir' }))

    expect(window.location.search).toBe('?client=e')
    expect(screen.getByRole('heading', { name: 'Elif Demir' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Özet' })).toHaveAttribute('aria-selected', 'true')
  })

  it('opens the client and the tab a link names, and keeps the tab for the next client', async () => {
    window.history.replaceState(null, '', '/clients?client=a&tab=daily')
    renderWithProviders(<ClientsScreen />)
    expect(screen.getByText('günlük içeriği')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Elif Demir' }))
    expect(window.location.search).toBe('?client=e&tab=daily')

    await userEvent.click(screen.getByRole('tab', { name: 'Özet' }))
    expect(window.location.search).toBe('?client=e')
    expect(screen.getByText('özet içeriği')).toBeInTheDocument()
  })

  it('says so when the link names an unknown client', () => {
    window.history.replaceState(null, '', '/clients?client=yok')
    renderWithProviders(<ClientsScreen />)
    expect(screen.getByText('Bu danışan bulunamadı.')).toBeInTheDocument()
  })
})
