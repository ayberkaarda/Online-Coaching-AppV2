// Signing out on a shared device with the real Supabase client: whatever the network does, the
// next account must find nothing of the previous one, and its own sign-in must be noticed.

import { useIsCoach, useSession, useSignOut } from '@repo/api-client'
import { SupabaseClientProvider } from '@repo/api-client/context'
import { NotifierProvider } from '@repo/api-client/notify'
import { queryKeys } from '@repo/api-client/query/keys'
import { makeQueryClient } from '@repo/api-client/query/queryClient'
import { createClient, type Session } from '@supabase/supabase-js'
import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=+$/, '')
const EXPIRES_AT = Math.floor(Date.now() / 1000) + 3600

function sessionOf(id: string): Session {
  const token = [
    { alg: 'HS256', typ: 'JWT' },
    { sub: id, exp: EXPIRES_AT },
  ]
    .map(encode)
    .join('.')
  return {
    access_token: `${token}.c2ln`,
    refresh_token: 'refresh',
    expires_at: EXPIRES_AT,
    expires_in: 3600,
    token_type: 'bearer',
    user: { id, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' },
  }
}

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })

/** `logout` answers the sign-out request; the coach role belongs to the account `coach` only. */
async function open(logout: () => Response | Promise<Response>) {
  const stored = new Map<string, string>()
  let account = 'coach'
  const supabase = createClient('http://auth.test', 'key', {
    global: {
      fetch: async (input) => {
        const url = String(input)
        if (url.includes('/logout')) return logout()
        if (url.includes('/token')) return json(sessionOf(account))
        if (url.includes('/user')) return json(sessionOf(account).user)
        return json(account === 'coach')
      },
    },
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'test-session',
      storage: {
        getItem: (key) => stored.get(key) ?? null,
        setItem: (key, value) => void stored.set(key, value),
        removeItem: (key) => void stored.delete(key),
      },
    },
  })
  stored.set('test-session', JSON.stringify(sessionOf('coach')))

  const queryClient = makeQueryClient()
  const notifier = { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }
  let signOut: () => Promise<void> = async () => undefined

  // Like the root of the mobile app: it stays mounted from one account to the next.
  function Gate() {
    const { data: session } = useSession()
    const coach = useIsCoach(Boolean(session))
    const role = coach.isPending ? 'waiting' : coach.data ? 'coach' : 'client'
    return <p>{session ? `${session.user.id} ${role}` : 'signed out'}</p>
  }
  function Exit() {
    signOut = useSignOut().mutateAsync
    return null
  }
  render(
    <SupabaseClientProvider client={supabase as never}>
      <NotifierProvider notifier={notifier}>
        <QueryClientProvider client={queryClient}>
          <Gate />
          <Exit />
        </QueryClientProvider>
      </NotifierProvider>
    </SupabaseClientProvider>
  )
  await screen.findByText('coach coach')
  queryClient.setQueryData(queryKeys.coachQueue(), [])
  queryClient.setQueryData(queryKeys.profiles(), [])

  return {
    supabase,
    queryClient,
    notifier,
    signOut: () => act(() => signOut()),
    /** Does not wait for the answer of the server. */
    startSignOut: () => signOut(),
    signInAs: (id: string) => {
      account = id
      return act(async () => {
        await supabase.auth.signInWithPassword({ email: `${id}@example.com`, password: 'x' })
      })
    },
  }
}

const answers: [string, () => Response][] = [
  ['the server answers', () => new Response(null, { status: 204 })],
  [
    'there is no network',
    () => {
      throw new TypeError('Network request failed')
    },
  ],
  ['the server fails', () => new Response('{}', { status: 500 })],
]

it.each(answers)('leaves nothing for the next account when %s', async (_name, logout) => {
  const app = await open(logout)
  await app.signOut()

  await screen.findByText('signed out')
  expect(app.queryClient.getQueryData(queryKeys.coachQueue())).toBeUndefined()
  expect(app.queryClient.getQueryData(queryKeys.profiles())).toBeUndefined()
  expect(app.notifier.success).toHaveBeenCalledWith('Çıkış yapıldı.')
  expect(app.notifier.error).not.toHaveBeenCalled()

  await app.signInAs('client')
  await screen.findByText('client client')
})

it.each(answers)('a late answer does not touch the next account when %s', async (_name, logout) => {
  let answer: () => void = () => undefined
  const waiting = new Promise<void>((resolve) => (answer = resolve))
  const app = await open(() => waiting.then(logout))
  const leaving = app.startSignOut()
  await screen.findByText('signed out')
  await app.signInAs('client')
  await screen.findByText('client client')
  app.queryClient.setQueryData(queryKeys.profiles(), [])

  await act(async () => {
    answer()
    await leaving
  })
  expect(screen.getByText('client client')).toBeInTheDocument()
  expect(app.queryClient.getQueryData(queryKeys.profiles())).toEqual([])
  expect(app.notifier.error).not.toHaveBeenCalled()
})

it('also forgets the account when the session ends without the button', async () => {
  const app = await open(() => new Response(null, { status: 204 }))
  await act(async () => {
    await app.supabase.auth.signOut({ scope: 'local' })
  })
  await waitFor(() => expect(app.queryClient.getQueryData(queryKeys.coachQueue())).toBeUndefined())
  await screen.findByText('signed out')
})
