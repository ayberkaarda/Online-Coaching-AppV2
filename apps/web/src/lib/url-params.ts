'use client'

// Screen state that has to survive a reload and the back button lives in the query string.
// The native history API keeps `useSearchParams` in sync without asking the server for the
// page again, so switching a client or a tab stays instant.

import { useSearchParams } from 'next/navigation'
import { useCallback } from 'react'

export type UrlPatch = Record<string, string | null>

/** Applies a patch to a query string; `null` removes the key. Pure. */
export function patchSearch(search: string, patch: UrlPatch): string {
  const next = new URLSearchParams(search)
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) next.delete(key)
    else next.set(key, value)
  }
  const query = next.toString()
  return query ? `?${query}` : ''
}

export function useUrlParams(): [
  Pick<URLSearchParams, 'get'>,
  (patch: UrlPatch, mode?: 'push' | 'replace') => void,
] {
  const params = useSearchParams()
  const update = useCallback((patch: UrlPatch, mode: 'push' | 'replace' = 'push') => {
    const url = window.location.pathname + patchSearch(window.location.search, patch)
    if (mode === 'push') window.history.pushState(null, '', url)
    else window.history.replaceState(null, '', url)
  }, [])
  return [params, update]
}
