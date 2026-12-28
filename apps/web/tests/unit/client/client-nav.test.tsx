// The client's sections: one URL per section, one marked section, and what is waiting in each.

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useNotifications, useSession, useUnreadCount } from '@repo/api-client'

import { ClientNav } from '@/components/shell/ClientNav'
import { parseSection, sectionHref } from '@/lib/client/sections'
import { useUnsavedWarning } from '@/lib/unsaved'

import { renderWithProviders, screen, userEvent } from '../test-utils'
import { routerVisits } from './navigation-stub'

vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useNotifications: vi.fn(),
  useSession: vi.fn(),
  useUnreadCount: vi.fn(),
}))
vi.mock('next/navigation', async () => (await import('./navigation-stub')).navigationStub)
vi.mock('next/link', async () => ({ default: (await import('./navigation-stub')).LinkStub }))

function Editor({ id }: { id: string }): null {
  useUnsavedWarning(id, true)
  return null
}

beforeEach(() => {
  window.history.replaceState(null, '', '/')
  routerVisits.length = 0
  vi.mocked(window.confirm).mockReset().mockReturnValue(true)
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
  vi.mocked(useSession).mockReturnValue({
    data: { user: { id: 'client-1' } },
  } as unknown as ReturnType<typeof useSession>)
  vi.mocked(useUnreadCount).mockReturnValue({ data: 3 } as ReturnType<typeof useUnreadCount>)
  vi.mocked(useNotifications).mockReturnValue({ data: [{ id: 'n1' }] } as unknown as ReturnType<
    typeof useNotifications
  >)
})

describe('section addresses', () => {
  it('opens today without a query and falls back to it for unknown values', () => {
    expect(sectionHref('today')).toBe('/')
    expect(sectionHref('stats', 'forms')).toBe('/?tab=stats&section=forms')
    expect(parseSection('workout')).toBe('workout')
    expect(parseSection('nope')).toBe('today')
    expect(parseSection(null)).toBe('today')
  })
})

describe('ClientNav', () => {
  it('lists every section once and marks only the open one', () => {
    window.history.replaceState(null, '', '/?tab=nutrition')
    renderWithProviders(<ClientNav footer={null} />)

    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/?tab=workout',
      '/?tab=nutrition',
      '/?tab=stats',
      '/?tab=daily',
      '/?tab=messages',
      '/?tab=announcements',
      '/profile',
    ])
    expect(links.filter((link) => link.getAttribute('aria-current') === 'page')).toEqual([
      screen.getByRole('link', { name: /Beslenme/ }),
    ])
  })

  it('says how many messages and notifications wait, in words', () => {
    renderWithProviders(<ClientNav footer={null} />)
    expect(screen.getByRole('link', { name: /3 okunmamış mesaj,\s*Sohbet/ })).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /1 okunmamış bildirim,\s*Bildirimler/ })
    ).toBeInTheDocument()
  })

  it('switches sections in place and drops the part of the old one', async () => {
    window.history.replaceState(null, '', '/?tab=stats&section=photos')
    renderWithProviders(<ClientNav footer={null} />)

    await userEvent.click(screen.getByRole('link', { name: /Antrenman/ }))

    expect(window.location.search).toBe('?tab=workout')
    expect(routerVisits).toEqual([])
    expect(screen.getByRole('link', { name: /Antrenman/ })).toHaveAttribute('aria-current', 'page')
  })

  it('leaves the way to the account and back from it to the router', async () => {
    const { unmount } = renderWithProviders(<ClientNav footer={null} />)
    await userEvent.click(screen.getByRole('link', { name: /Hesap/ }))
    unmount()
    window.history.replaceState(null, '', '/profile')
    renderWithProviders(<ClientNav footer={null} />)
    expect(screen.getByRole('link', { name: /Hesap/ })).toHaveAttribute('aria-current', 'page')
    await userEvent.click(screen.getByRole('link', { name: /Antrenman/ }))

    expect(routerVisits).toEqual(['/profile', '/?tab=workout'])
  })

  it('asks before typed work is lost and stays when the answer is no', async () => {
    vi.mocked(window.confirm).mockReturnValue(false)
    renderWithProviders(
      <>
        <Editor id="nutrition" />
        <ClientNav footer={null} />
      </>
    )
    await userEvent.click(screen.getByRole('link', { name: /Antrenman/ }))
    expect(window.confirm).toHaveBeenCalledTimes(1)
    expect(window.location.search).toBe('')
    expect(routerVisits).toEqual([])
  })

  it('keeps a running workout across sections but asks before the page is left', async () => {
    renderWithProviders(
      <>
        <Editor id="live-workout" />
        <ClientNav footer={null} />
      </>
    )
    await userEvent.click(screen.getByRole('link', { name: /Sohbet/ }))
    expect(window.confirm).not.toHaveBeenCalled()
    expect(window.location.search).toBe('?tab=messages')

    vi.mocked(window.confirm).mockReturnValue(false)
    await userEvent.click(screen.getByRole('link', { name: /Hesap/ }))
    expect(window.confirm).toHaveBeenCalledTimes(1)
    expect(routerVisits).toEqual([])
  })
})
