'use client'

// The sections of the client's home. The open one lives in the query string, with the same keys
// the coach uses for the client page and the activity log uses for tab views.

import { usePathname } from 'next/navigation'
import { useCallback } from 'react'

import { confirmLeave } from '@/lib/unsaved'
import { patchSearch, useUrlParams } from '@/lib/url-params'

export const CLIENT_SECTIONS = [
  'today',
  'workout',
  'nutrition',
  'stats',
  'daily',
  'messages',
  'announcements',
] as const

export type ClientSection = (typeof CLIENT_SECTIONS)[number]

/** Editors that stay mounted while the section changes; leaving the page still ends them. */
export const LIVE_WORKOUT = 'live-workout'

/** An unknown value opens the first section instead of an empty page. */
export function parseSection(value: string | null): ClientSection {
  return CLIENT_SECTIONS.find((section) => section === value) ?? 'today'
}

export function sectionHref(section: ClientSection, part: string | null = null): string {
  return `/${patchSearch('', { tab: section === 'today' ? null : section, section: part })}`
}

export function useOpenSection(): ClientSection {
  const [params] = useUrlParams()
  return parseSection(params.get('tab'))
}

/**
 * For `<Link onNavigate>`: asks before typed work is lost, and switches sections of the home
 * without a round trip. Every other link is left to the router.
 */
export function useSectionLink(): (href: string, event: { preventDefault: () => void }) => void {
  const pathname = usePathname()
  const [, setParams] = useUrlParams()

  return useCallback(
    (href, event) => {
      const target = new URL(href, window.location.origin)
      const staysHome = pathname === '/' && target.pathname === '/'
      if (!confirmLeave(staysHome ? LIVE_WORKOUT : undefined)) {
        event.preventDefault()
        return
      }
      if (!staysHome) return
      event.preventDefault()
      setParams({
        tab: target.searchParams.get('tab'),
        section: target.searchParams.get('section'),
      })
      window.scrollTo(0, 0)
    },
    [pathname, setParams]
  )
}
