// When the coach screens open, and that nothing stays behind for the next account.

import { act, renderHook } from '@testing-library/react'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useIsCoach, useMfaStatus, useSession } from '@repo/api-client'
import { queryKeys } from '@repo/api-client/query/keys'

import { useCoachAccess } from '@/lib/coach/access'
import {
  getQueueSession,
  openQueueSession,
  resetQueueSession,
  setDraft,
} from '@/lib/coach/queue-session'
import { clearDrafts, hasDrafts, useServerDraft } from '@/lib/drafts'
import { useIdentityReset } from '@/lib/use-identity-reset'

import { createHookWrapper } from '../test-utils'

vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useIsCoach: vi.fn(),
  useMfaStatus: vi.fn(),
  useSession: vi.fn(),
}))

type AnyHook = (...args: never[]) => unknown
const stub = (hook: AnyHook, value: unknown): void => {
  vi.mocked(hook).mockReturnValue(value)
}
const DONE = { isPending: false, isFetching: false, isLoading: false, isError: false }
const mfa = (patch: object) => ({
  ...DONE,
  data: { hasVerifiedFactor: true, needsStepUp: false, isAal2: true, ...patch },
})

describe('coach access', () => {
  beforeEach(() => {
    stub(useSession, { ...DONE, data: { user: { id: 'coach' } } })
    stub(useIsCoach, { ...DONE, data: true })
  })

  it.each([
    ['a confirmed second step', mfa({}), 'coach'],
    ['a session below the second step', mfa({ isAal2: false }), 'locked'],
    ['a missing factor', mfa({ hasVerifiedFactor: false }), 'locked'],
    ['a pending step-up', mfa({ needsStepUp: true }), 'locked'],
    ['a check that failed', { ...DONE, isError: true, data: undefined }, 'error'],
    ['a check that is running', { ...DONE, isPending: true, isFetching: true }, 'loading'],
    ['a retry', { ...DONE, isError: true, isFetching: true, data: undefined }, 'loading'],
    ['a later check that failed', { ...mfa({}), isError: true }, 'coach'],
  ])('%s', (_case, status, expected) => {
    stub(useMfaStatus, status)
    expect(renderHook(() => useCoachAccess()).result.current).toBe(expected)
  })
})

describe('changing the account', () => {
  const session = (id: string) => ({ user: { id } })

  function setup(first: unknown) {
    const { Wrapper, queryClient } = createHookWrapper()
    queryClient.setDefaultOptions({ queries: { gcTime: Infinity } })
    if (first !== undefined) queryClient.setQueryData(queryKeys.session(), first)
    const { result } = renderHook(() => useIdentityReset(), { wrapper: Wrapper })
    const draft = renderHook(() =>
      useServerDraft({
        key: 'x',
        saved: { a: '' },
        refetch: async () => ({ isError: false, data: { a: '' } }),
        isSame: (a, b) => a === b,
        keep: true,
      })
    )
    act(() => {
      openQueueSession('a')
      setDraft('form:1', 'gizli')
      queryClient.setQueryData(queryKeys.profiles(), ['gizli'])
      draft.result.current.change(() => ({ a: 'gizli' }))
    })
    const change = (next: unknown): void =>
      act(() => void queryClient.setQueryData(queryKeys.session(), next))
    const isClean = (): boolean =>
      queryClient.getQueryData(queryKeys.profiles()) === undefined &&
      Object.keys(getQueueSession().drafts).length === 0 &&
      !hasDrafts()
    return { result, change, isClean, queryClient }
  }

  const dismiss = vi.spyOn(toast, 'dismiss')

  beforeEach(() => {
    dismiss.mockClear()
    sessionStorage.clear()
    resetQueueSession()
    clearDrafts()
  })

  it('clears everything on sign-out without mounting the page again', () => {
    const { result, change, isClean, queryClient } = setup(session('a'))
    change(null)
    expect(isClean()).toBe(true)
    expect(dismiss).toHaveBeenCalledOnce()
    expect(queryClient.getQueryData(queryKeys.session())).toBeNull()
    expect(result.current).toBe(0)
  })

  it('clears everything and mounts the page again when another account takes over', () => {
    const { result, change, isClean } = setup(session('a'))
    change(session('b'))
    expect(isClean()).toBe(true)
    expect(result.current).toBe(1)
  })

  it('keeps everything when only the token was renewed or the session became known', () => {
    const renewed = setup(session('a'))
    renewed.change({ ...session('a'), access_token: 'new' })
    expect(renewed.isClean()).toBe(false)

    const known = setup(undefined)
    known.change(session('a'))
    expect(known.isClean()).toBe(false)
    expect(dismiss).not.toHaveBeenCalled()
  })
})
