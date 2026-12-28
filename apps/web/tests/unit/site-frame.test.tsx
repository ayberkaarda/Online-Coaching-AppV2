// The sections around the pages: who gets which, and what stands there before the role is known.

import { usePathname } from 'next/navigation'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SiteFrame } from '@/components/shell/SiteFrame'
import { useClientAccount, type ClientAccount } from '@/lib/client/access'
import { useCoachAccess, type CoachAccess } from '@/lib/coach/access'

import { renderWithProviders, screen } from './test-utils'

vi.mock('next/navigation', () => ({
  usePathname: vi.fn(() => '/'),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))
vi.mock('@/lib/client/access', () => ({ useClientAccount: vi.fn() }))
vi.mock('@/lib/coach/access', () => ({ useCoachAccess: vi.fn() }))
vi.mock('@/lib/coach/use-answer-sender', () => ({ useAnswerSender: vi.fn() }))
vi.mock('@/lib/use-identity-reset', () => ({ useIdentityReset: () => 0 }))
vi.mock('@/components/shell/ShellControls', () => ({ ShellControls: () => null }))
vi.mock('@/components/shell/ClientNav', () => ({
  ClientNav: () => <nav aria-label="Danışan paneli" />,
}))
vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useSession: () => ({ data: undefined }),
}))

function show(access: CoachAccess, account: ClientAccount = 'loading', path = '/') {
  vi.mocked(useCoachAccess).mockReturnValue(access)
  vi.mocked(useClientAccount).mockReturnValue(account)
  vi.mocked(usePathname).mockReturnValue(path)
  return renderWithProviders(
    <SiteFrame>
      <p>Sayfa</p>
    </SiteFrame>
  )
}

/** The brand-coloured box, with or without sections in it. */
const railOf = (container: HTMLElement) => container.querySelector('.bg-brand')

describe('SiteFrame', () => {
  beforeEach(() => vi.clearAllMocks())

  it('holds the place of the rail while the role is being read', () => {
    const { container } = show('loading')
    expect(railOf(container)).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.getByText('Sayfa')).toBeInTheDocument()
  })

  it('keeps the place while a client account is being read', () => {
    const { container } = show('client', 'loading')
    expect(railOf(container)).toHaveAttribute('aria-hidden', 'true')
  })

  it('gives the coach and the client their own sections', () => {
    const coach = show('coach')
    expect(screen.getByRole('navigation', { name: 'Koç paneli' })).toBeInTheDocument()
    coach.unmount()

    show('client', 'active')
    expect(screen.getByRole('navigation', { name: 'Danışan paneli' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Koç paneli' })).not.toBeInTheDocument()
  })

  it('gives a passive client a way out of the account pages', () => {
    const { container } = show('client', 'passive', '/verilerim')
    expect(screen.getByRole('link', { name: 'Ana sayfa' })).toHaveAttribute('href', '/')
    expect(railOf(container)).toBeNull()
  })

  it.each([
    ['a passive client', 'client', 'passive', '/'],
    ['a signed-out visitor', 'signed-out', 'loading', '/'],
    ['the sign-in page', 'loading', 'loading', '/login'],
  ] as const)('puts nothing around the page for %s', (_, access, account, path) => {
    const { container } = show(access, account, path)
    expect(railOf(container)).toBeNull()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })
})
