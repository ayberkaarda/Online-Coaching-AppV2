import { expect, it, vi } from 'vitest'

import { useCoachResetClientPassword } from '@repo/api-client'
import type { Profile } from '@repo/types'

import { PasswordReset } from '@/components/users/PasswordReset'

import { renderWithProviders, screen, userEvent } from '../test-utils'

vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useCoachResetClientPassword: vi.fn(),
}))

it('sends the link only after the coach has confirmed the client', async () => {
  const mutate = vi.fn()
  vi.mocked(useCoachResetClientPassword).mockReturnValue({
    mutate,
    isPending: false,
  } as unknown as ReturnType<typeof useCoachResetClientPassword>)
  const profile = { id: 'c-1', full_name: 'Ada', email: 'ada@example.test' } as Profile
  renderWithProviders(<PasswordReset profile={profile} />)

  await userEvent.click(screen.getByRole('button', { name: 'Şifre yenileme bağlantısı gönder' }))
  expect(mutate).not.toHaveBeenCalled()
  expect(screen.getByText(/Ada için bağlantı ada@example.test/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Evet, gönder' }))
  expect(mutate).toHaveBeenCalledWith({ clientId: 'c-1' }, expect.anything())
})
