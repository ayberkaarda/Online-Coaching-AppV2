// Leaving for good: the passive account screen and account deletion, which both share.

import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  DELETE_ACCOUNT_CONFIRMATION,
  useDeleteAccount,
  useProfile,
  useSession,
  useSignOut,
} from '@repo/api-client'

import { ClientHome } from '@/components/client/ClientHome'

import { renderWithProviders as render, screen, userEvent, within } from '../test-utils'

const replace = vi.fn()
vi.mock('next/navigation', async () => ({
  ...(await import('./navigation-stub')).navigationStub,
  useRouter: () => ({ push: vi.fn(), replace }),
}))
vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useDeleteAccount: vi.fn(),
  useProfile: vi.fn(),
  useSession: vi.fn(),
  useSignOut: vi.fn(),
}))

const remove = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useSession).mockReturnValue({
    data: { user: { id: 'client-1' } },
  } as unknown as ReturnType<typeof useSession>)
  vi.mocked(useProfile).mockReturnValue({
    isPending: false,
    data: { role: 'client', is_active: false },
  } as unknown as ReturnType<typeof useProfile>)
  vi.mocked(useSignOut).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useSignOut>)
  vi.mocked(useDeleteAccount).mockReturnValue({
    mutate: remove,
    isPending: false,
  } as unknown as ReturnType<typeof useDeleteAccount>)
})

describe('passive client', () => {
  it('sees the explanation, sign out and account deletion, nothing else', () => {
    render(<ClientHome />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Koçluk hizmetin sona erdi' })
    ).toBeInTheDocument()
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Çıkış yap',
      'Hesabımı sil',
    ])
  })
})

describe('account deletion', () => {
  async function arm(): Promise<{ input: HTMLElement; submit: HTMLElement }> {
    render(<ClientHome />)
    const section = within(screen.getByRole('region', { name: 'Hesabımı sil' }))
    await userEvent.click(section.getByRole('button', { name: 'Hesabımı sil' }))
    return {
      input: section.getByLabelText(/Onaylamak için/),
      submit: section.getByRole('button', { name: 'Hesabımı kalıcı olarak sil' }),
    }
  }

  it('needs the exact phrase, in its Turkish capitals', async () => {
    const { input, submit } = await arm()
    expect(submit).toBeDisabled()

    await userEvent.type(input, 'HESABIMI SIL')
    expect(submit).toBeDisabled()
    expect(remove).not.toHaveBeenCalled()

    await userEvent.clear(input)
    await userEvent.type(input, `${DELETE_ACCOUNT_CONFIRMATION} `)
    await userEvent.click(submit)
    expect(remove).toHaveBeenCalledWith(
      { confirmation: DELETE_ACCOUNT_CONFIRMATION },
      expect.anything()
    )
  })

  it('forgets the typed phrase when the user backs out', async () => {
    const { input } = await arm()
    await userEvent.type(input, DELETE_ACCOUNT_CONFIRMATION)
    await userEvent.click(screen.getByRole('button', { name: 'Vazgeç' }))
    await userEvent.click(screen.getByRole('button', { name: 'Hesabımı sil' }))
    expect(screen.getByLabelText(/Onaylamak için/)).toHaveValue('')
  })
})
