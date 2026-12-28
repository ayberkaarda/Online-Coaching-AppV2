// The call that asks the server to check an uploaded photo (B-059).

import { renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SupabaseClientProvider } from '@repo/api-client/context'
import { useVerifyStoredImage } from '@repo/api-client/stored-image'

import { asSupabaseClient } from './test-utils'

const remove = vi.fn(async () => ({ error: null }))
const getSession = vi.fn()
const fetchMock = vi.fn()
const client = asSupabaseClient({
  auth: { getSession },
  storage: { from: () => ({ remove }) },
})

function verifier(apiBaseUrl?: string | null) {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(SupabaseClientProvider, { client, apiBaseUrl }, children)
  return renderHook(() => useVerifyStoredImage(), { wrapper }).result.current
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('fetch', fetchMock)
  getSession.mockResolvedValue({ data: { session: { access_token: 'token-1' } } })
  fetchMock.mockResolvedValue(new Response('{"ok":true}', { status: 200 }))
})
afterEach(() => vi.unstubAllGlobals())

describe('useVerifyStoredImage', () => {
  it.each([
    [undefined, '/api/attachments/verify'],
    ['https://web.example', 'https://web.example/api/attachments/verify'],
  ])('with base address %s it calls %s', async (base, url) => {
    await verifier(base)('avatars', 'a.png')
    const [calledUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(calledUrl).toBe(url)
    expect(JSON.parse(String(init.body))).toEqual({ bucket: 'avatars', path: 'a.png' })
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer token-1')
    expect(remove).not.toHaveBeenCalled()
  })

  it('shows the reason of the server and removes the file', async () => {
    const body = { error: { code: 'CONTENT_MISMATCH', message: 'Dosya uygun değil.' } }
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status: 422 }))
    await expect(verifier()('avatars', 'a.png')).rejects.toThrow('Dosya uygun değil.')
    expect(remove).toHaveBeenCalledWith(['a.png'])
  })

  it('sends nothing without a session or without the address of the web app', async () => {
    await expect(verifier(null)('avatars', 'a.png')).rejects.toThrow('ayarlanmamış')
    getSession.mockResolvedValue({ data: { session: null } })
    await expect(verifier()('avatars', 'b.png')).rejects.toThrow('Oturumunuz sona ermiş')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(remove).toHaveBeenCalledTimes(2)
  })
})
