// The sign-in captcha on the web pages: off without a site key, and once it is on the form waits
// for a token, sends it once and asks for a new one after a failed attempt.

import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import CaptchaPage from '@/app/captcha/page'
import ForgotPasswordPage from '@/app/forgot-password/page'
import LoginPage from '@/app/login/page'
import { clientEnv } from '@/env'
import { loadTurnstile, type TurnstileOptions } from '@/lib/turnstile'

import { asSupabaseClient, renderWithProviders } from './test-utils'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}))

const widgets: TurnstileOptions[] = []
const remove = vi.fn()
const fetchMock = vi.fn<typeof fetch>()

/** The widget on the page is the last one drawn. */
function widget(): TurnstileOptions {
  const last = widgets.at(-1)
  if (!last) throw new Error('no captcha widget was drawn')
  return last
}

function sentBodies(): unknown[] {
  return fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)) as unknown)
}

async function fillLogin(): Promise<ReturnType<typeof userEvent.setup>> {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('E-posta'), 'biri@example.com')
  await user.type(screen.getByLabelText('Şifre'), 'gizli-sifre')
  return user
}

const loginButton = () => screen.getByRole('button', { name: 'Giriş yap' })

beforeEach(() => {
  widgets.length = 0
  remove.mockReset()
  window.turnstile = {
    render: (_container, options) => {
      widgets.push(options)
      return `widget-${widgets.length}`
    },
    remove,
  }
  fetchMock.mockReset()
  fetchMock.mockImplementation(() =>
    Promise.resolve(
      Response.json({ error: { code: 'INVALID_CREDENTIALS', message: 'Hatalı.' } }, { status: 401 })
    )
  )
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  delete window.turnstile
  delete window.ReactNativeWebView
  delete clientEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY
})

describe('without a site key', () => {
  it('signs in as before', async () => {
    renderWithProviders(<LoginPage />, { supabaseClient: asSupabaseClient({}) })
    const user = await fillLogin()
    await user.click(loginButton())

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(sentBodies()).toEqual([{ email: 'biri@example.com', password: 'gizli-sifre' }])
    expect(widgets).toHaveLength(0)
  })
})

describe('with a site key', () => {
  beforeEach(() => {
    clientEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY = 'site-key'
  })

  it('waits for the token, sends it, and gets a new one after a failed attempt', async () => {
    renderWithProviders(<LoginPage />, { supabaseClient: asSupabaseClient({}) })
    const user = await fillLogin()
    await waitFor(() => expect(widgets).toHaveLength(1))
    expect(widget().sitekey).toBe('site-key')
    expect(loginButton()).toBeDisabled()

    // Enter in a field submits the form without the button.
    await user.type(screen.getByLabelText('Şifre'), '{Enter}')
    expect(fetchMock).not.toHaveBeenCalled()

    act(() => widget().callback('first'))
    await user.click(loginButton())
    await waitFor(() => expect(widgets).toHaveLength(2))
    expect(remove).toHaveBeenCalledWith('widget-1')
    expect(loginButton()).toBeDisabled()

    act(() => widget().callback('second'))
    await user.click(loginButton())
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(sentBodies()).toMatchObject([{ captchaToken: 'first' }, { captchaToken: 'second' }])
  })

  it('waits again when the token expires', async () => {
    renderWithProviders(<LoginPage />, { supabaseClient: asSupabaseClient({}) })
    await waitFor(() => expect(widgets).toHaveLength(1))
    act(() => widget().callback('first'))
    expect(loginButton()).toBeEnabled()
    act(() => widget()['expired-callback']())
    expect(loginButton()).toBeDisabled()
  })

  it('lets the auth server decide when the widget fails', async () => {
    renderWithProviders(<LoginPage />, { supabaseClient: asSupabaseClient({}) })
    const user = await fillLogin()
    await waitFor(() => expect(widgets).toHaveLength(1))
    act(() => void widget()['error-callback']())

    expect(screen.getByRole('alert')).toHaveTextContent('Güvenlik doğrulaması yüklenemedi')
    await user.click(loginButton())
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(sentBodies()[0]).not.toHaveProperty('captchaToken')
  })

  it('draws the small widget where the wide one does not fit', async () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(288)
    renderWithProviders(<LoginPage />, { supabaseClient: asSupabaseClient({}) })
    await waitFor(() => expect(widgets).toHaveLength(1))
    expect(widget().size).toBe('compact')
    width.mockRestore()
  })

  it('loads the script once and tries again after a failure', async () => {
    const api = window.turnstile
    delete window.turnstile
    const scripts = () =>
      document.querySelectorAll<HTMLScriptElement>('script[src*="challenges.cloudflare.com"]')

    const failing = Promise.all([loadTurnstile(), loadTurnstile()])
    expect(scripts()).toHaveLength(1)
    scripts()[0]?.dispatchEvent(new Event('error'))
    await expect(failing).rejects.toThrow('could not be loaded')
    expect(scripts()).toHaveLength(0)

    const second = loadTurnstile()
    expect(scripts()).toHaveLength(1)
    window.turnstile = api
    scripts()[0]?.dispatchEvent(new Event('load'))
    await expect(second).resolves.toBe(api)
    scripts()[0]?.remove()
  })

  it('sends the token with a password reset', async () => {
    const resetPasswordForEmail = vi.fn().mockResolvedValue({ data: {}, error: null })
    renderWithProviders(<ForgotPasswordPage />, {
      supabaseClient: asSupabaseClient({ auth: { resetPasswordForEmail } }),
    })
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('E-posta'), 'biri@example.com')
    await waitFor(() => expect(widgets).toHaveLength(1))
    act(() => widget().callback('solved'))
    await user.click(screen.getByRole('button', { name: 'Bağlantı gönder' }))

    await waitFor(() =>
      expect(resetPasswordForEmail).toHaveBeenCalledWith(
        'biri@example.com',
        expect.objectContaining({ captchaToken: 'solved' })
      )
    )
  })

  it('hands the token of the captcha page to the mobile app', async () => {
    const postMessage = vi.fn()
    window.ReactNativeWebView = { postMessage }
    renderWithProviders(<CaptchaPage />)
    await waitFor(() => expect(widgets).toHaveLength(1))
    expect(postMessage).not.toHaveBeenCalled()

    act(() => widget().callback('solved'))
    expect(postMessage.mock.calls).toEqual([[JSON.stringify({ type: 'captcha', token: 'solved' })]])
  })
})
