'use client'

// The brand-coloured navigation: a rail beside the content, a bar at the bottom on phones.
// It knows nothing about roles; the caller passes the sections.

import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import type { JSX, ReactNode } from 'react'

import { SarmalMark } from '@/components/brand/SarmalMark'
import { cn } from '@/lib/utils'

export interface ShellItem {
  href: string
  label: string
  /** Used in the phone bar when the full label is too long for one line. */
  shortLabel?: string
  icon: LucideIcon
  /** Things waiting in the section; nothing is shown for 0. */
  badge?: { count: number; label: string }
  /** Left out of the phone bar; the caller offers another way in. */
  railOnly?: boolean
}

export interface ShellNavProps {
  /** Accessible name of the navigation landmark. */
  label: string
  items: readonly ShellItem[]
  activeHref: string
  /** Theme and sign-out; only the rail has room for them. */
  footer?: ReactNode
  /** Lets the caller switch a section inside the page, or ask before typed work is lost. */
  onNavigate?: (href: string, event: { preventDefault: () => void }) => void
}

/** Shared by links and buttons, so everything in the rail has the same shape. */
export const railControl =
  'flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-control px-1 py-2 text-center text-[13px] leading-tight font-bold focus-visible:outline-brand-fg'

const NAV_BOX =
  'fixed inset-x-0 bottom-0 z-40 flex bg-brand px-1 pb-[env(safe-area-inset-bottom)] text-brand-fg md:sticky md:inset-x-auto md:top-0 md:bottom-auto md:h-dvh md:w-24 md:shrink-0 md:flex-col md:items-stretch md:overflow-y-auto md:px-2 md:pt-5 md:pb-3'

/** The empty rail while the role is still being read, so the page does not move when it is. */
export function ShellPlaceholder(): JSX.Element {
  return (
    <div
      aria-hidden="true"
      className={cn(NAV_BOX, 'max-md:h-[calc(3.5rem+env(safe-area-inset-bottom))]')}
    >
      <SarmalMark size={36} className="hidden shrink-0 self-center md:block" />
    </div>
  )
}

export function ShellNav({
  label,
  items,
  activeHref,
  footer,
  onNavigate,
}: ShellNavProps): JSX.Element {
  return (
    <nav aria-label={label} className={NAV_BOX}>
      <SarmalMark size={36} className="mb-6 hidden shrink-0 self-center md:block" />
      <ul className="flex w-full justify-between md:flex-col md:gap-1">
        {items.map((item) => {
          const isActive = item.href === activeHref
          return (
            <li
              key={item.href}
              className={cn('min-w-0 flex-1 md:flex-none', item.railOnly && 'max-md:hidden')}
            >
              <Link
                href={item.href}
                onNavigate={onNavigate ? (event) => onNavigate(item.href, event) : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  railControl,
                  'max-md:px-0 max-md:text-xs',
                  isActive
                    ? // Forced colours drop the fill, so the current section also gets an outline.
                      'bg-canvas text-accent focus-visible:outline-accent forced-colors:outline-2'
                    : 'hover:bg-brand-fg/15 active:bg-brand-fg/15'
                )}
              >
                <span className="relative">
                  <item.icon aria-hidden="true" className="h-6 w-6 shrink-0" />
                  {item.badge && item.badge.count > 0 ? (
                    <span
                      className={cn(
                        'absolute -top-2 left-3.5 min-w-5 rounded-pill px-1 text-center font-mono text-xs leading-5',
                        isActive ? 'bg-brand text-brand-fg' : 'bg-brand-fg text-brand'
                      )}
                    >
                      <span aria-hidden="true">
                        {item.badge.count > 99 ? '99+' : item.badge.count}
                      </span>
                      <span className="sr-only">{`${item.badge.count} ${item.badge.label}, `}</span>
                    </span>
                  ) : null}
                </span>
                <span className="hidden md:inline">{item.label}</span>
                <span className="max-w-full truncate md:hidden">
                  {item.shortLabel ?? item.label}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      {footer ? <div className="mt-auto hidden pt-4 md:block">{footer}</div> : null}
    </nav>
  )
}

export interface AppShellProps {
  /** null renders the page alone, without changing the tree, so nothing remounts. */
  nav: ReactNode | null
  children: ReactNode
}

export function AppShell({ nav, children }: AppShellProps): JSX.Element {
  return (
    // Both boxes keep their layout with and without the rail. Switching them from `contents`
    // squeezed the page to nothing for one frame when the rail arrived.
    // Rows, chips and links in the shell show their own pressed state.
    <div className="[-webkit-tap-highlight-color:transparent] md:flex">
      {nav}
      <div
        className={cn(
          'min-w-0 flex-1',
          nav ? 'pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0' : null
        )}
      >
        {children}
      </div>
    </div>
  )
}
