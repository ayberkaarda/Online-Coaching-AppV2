import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { NotificationForm } from '@/components/NotificationForm'
import { useSendNotification } from '@repo/api-client'
import type { Profile } from '@repo/types'

import { screen, userEvent, waitFor } from '../test-utils'

vi.mock('@repo/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@repo/api-client')>()
  return { ...actual, useSendNotification: vi.fn() }
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'p-1',
    full_name: 'Test Kullanıcı',
    email: 'test@example.com',
    role: 'client',
    avatar_path: null,
    nutrition_plan: null,
    workout_plan: null,
    current_streak: 0,
    is_active: true,
    last_checkin_at: null,
    // Faz 4.8 (§7c) etkinlik kaydı rıza kolonları — profiles Row'un parçası.
    activity_consent_granted_at: null,
    activity_consent_revoked_at: null,
    activity_consent_version: null,
    // Künye dilimi — profiles Row'un parçası (ikisi de nullable).
    birth_date: null,
    height_cm: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

// NotificationForm yalnızca bu alanları okur; useMutation'ın tüm union tipini taklit
// etmek yerine gerçekten kullanılan alanları modelleyip gerçek dönüş tipine cast ediyoruz.
interface MockSendNotificationResult {
  mutateAsync: ReturnType<typeof vi.fn>
  isPending: boolean
}

function mockSendNotification(
  overrides: Partial<MockSendNotificationResult> = {}
): ReturnType<typeof useSendNotification> {
  const base: MockSendNotificationResult = {
    mutateAsync: vi.fn().mockResolvedValue(1),
    isPending: false,
  }
  return { ...base, ...overrides } as unknown as ReturnType<typeof useSendNotification>
}

// notificationSchema, target alanı için "all" veya geçerli bir UUID bekliyor;
// bu yüzden sahte danışan id'leri gerçekçi UUID v4 formatında olmalı.
const CLIENT_1_ID = '11111111-1111-4111-8111-111111111111'
const CLIENT_2_ID = '22222222-2222-4222-8222-222222222222'

const clients: Profile[] = [
  makeProfile({ id: 'coach-1', role: 'coach', full_name: 'Deniz Koç' }),
  makeProfile({ id: CLIENT_1_ID, role: 'client', full_name: 'Ahmet Yılmaz' }),
  makeProfile({ id: CLIENT_2_ID, role: 'client', full_name: 'Elif Demir' }),
]

describe('NotificationForm', () => {
  it('boş başlıkla gönderince zod hata mesajı role="alert" ile görünür ve mutation çağrılmaz', async () => {
    const mutation = mockSendNotification()
    vi.mocked(useSendNotification).mockReturnValue(mutation)
    const user = userEvent.setup()

    render(<NotificationForm clients={clients} />)

    await user.type(screen.getByLabelText('Mesaj'), 'Sadece mesaj dolduruldu.')
    await user.click(screen.getByRole('button', { name: 'Gönder' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Başlık zorunludur.')
    expect(mutation.mutateAsync).not.toHaveBeenCalled()
  })

  it('geçerli form + target="all" ile mutation coach olmayan tüm danışanların id\'leriyle çağrılır', async () => {
    const mutation = mockSendNotification()
    vi.mocked(useSendNotification).mockReturnValue(mutation)
    const user = userEvent.setup()

    render(<NotificationForm clients={clients} />)

    await user.type(screen.getByLabelText('Başlık'), 'Yeni Duyuru')
    await user.type(screen.getByLabelText('Mesaj'), 'Herkese mesaj.')
    await user.click(screen.getByRole('button', { name: 'Gönder' }))

    await waitFor(() => expect(mutation.mutateAsync).toHaveBeenCalledTimes(1))
    expect(mutation.mutateAsync).toHaveBeenCalledWith({
      clientIds: [CLIENT_1_ID, CLIENT_2_ID],
      title: 'Yeni Duyuru',
      message: 'Herkese mesaj.',
    })
  })

  it('tek danışan seçilince mutation clientIds: [seçilenId] ile çağrılır', async () => {
    const mutation = mockSendNotification()
    vi.mocked(useSendNotification).mockReturnValue(mutation)
    const user = userEvent.setup()

    render(<NotificationForm clients={clients} />)

    await user.selectOptions(screen.getByLabelText('Kime'), CLIENT_1_ID)
    await user.type(screen.getByLabelText('Başlık'), 'Özel Not')
    await user.type(screen.getByLabelText('Mesaj'), 'Sadece sana.')
    await user.click(screen.getByRole('button', { name: 'Gönder' }))

    await waitFor(() => expect(mutation.mutateAsync).toHaveBeenCalledTimes(1))
    expect(mutation.mutateAsync).toHaveBeenCalledWith({
      clientIds: [CLIENT_1_ID],
      title: 'Özel Not',
      message: 'Sadece sana.',
    })
  })

  it('an unknown recipient chooses nobody and nothing is sent until the coach picks', async () => {
    const mutation = mockSendNotification()
    vi.mocked(useSendNotification).mockReturnValue(mutation)
    const user = userEvent.setup()

    render(
      <NotificationForm clients={clients} initialTarget="33333333-3333-4333-8333-333333333333" />
    )
    expect(screen.getByRole('option', { name: 'Danışan seç' })).toHaveProperty('selected', true)
    expect(screen.getByRole('alert')).toHaveTextContent('Danışan bulunamadı.')

    await user.type(screen.getByLabelText('Başlık'), 'Özel Not')
    await user.type(screen.getByLabelText('Mesaj'), 'Sadece sana.')
    await user.click(screen.getByRole('button', { name: 'Gönder' }))
    expect(mutation.mutateAsync).not.toHaveBeenCalled()

    await user.selectOptions(screen.getByLabelText('Kime'), CLIENT_2_ID)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Gönder' }))
    await waitFor(() => expect(mutation.mutateAsync).toHaveBeenCalledTimes(1))
    expect(mutation.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ clientIds: [CLIENT_2_ID] })
    )
  })

  it('never falls back to everybody when the chosen client leaves the list', async () => {
    const mutation = mockSendNotification()
    vi.mocked(useSendNotification).mockReturnValue(mutation)
    const user = userEvent.setup()

    const { rerender } = render(<NotificationForm clients={clients} initialTarget={CLIENT_1_ID} />)
    await user.type(screen.getByLabelText('Başlık'), 'Özel Not')
    await user.type(screen.getByLabelText('Mesaj'), 'Sadece sana.')
    rerender(
      <NotificationForm
        clients={clients.filter((client) => client.id !== CLIENT_1_ID)}
        initialTarget={CLIENT_1_ID}
      />
    )
    await user.click(screen.getByRole('button', { name: 'Gönder' }))

    expect(screen.getByRole('option', { name: 'Danışan seç' })).toHaveProperty('selected', true)
    expect(screen.getByLabelText('Başlık')).toHaveValue('Özel Not')
    expect(mutation.mutateAsync).not.toHaveBeenCalled()
  })

  it('isPending iken buton disabled olur ve metin "Gönderiliyor..." olur', () => {
    const mutation = mockSendNotification({ isPending: true })
    vi.mocked(useSendNotification).mockReturnValue(mutation)

    render(<NotificationForm clients={clients} />)

    const button = screen.getByRole('button', { name: 'Gönderiliyor...' })
    expect(button).toBeDisabled()
  })

  it("tüm input'ların erişilebilir bir adı vardır (getByLabelText)", () => {
    const mutation = mockSendNotification()
    vi.mocked(useSendNotification).mockReturnValue(mutation)

    render(<NotificationForm clients={clients} />)

    expect(screen.getByLabelText('Kime')).toBeInTheDocument()
    expect(screen.getByLabelText('Başlık')).toBeInTheDocument()
    expect(screen.getByLabelText('Mesaj')).toBeInTheDocument()
  })
})
