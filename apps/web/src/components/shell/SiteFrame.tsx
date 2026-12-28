'use client'

// Puts the sections around the pages, the coach's or the client's. It sits in the root layout,
// so the rail stays where it is while the page beside it changes. Signed-out pages and passive
// accounts pass through untouched.

import { Inbox, Megaphone, User, UserCog, Users } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { JSX, ReactNode } from 'react'
import { Fragment, useEffect } from 'react'

import { useSession } from '@repo/api-client'

import {
  AppShell,
  ShellNav,
  ShellPlaceholder,
  railControl,
  type ShellItem,
} from '@/components/shell/AppShell'
import { ClientNav } from '@/components/shell/ClientNav'
import { ShellControls } from '@/components/shell/ShellControls'
import { buttonOutline } from '@/components/ui/controls'
import { useClientAccount } from '@/lib/client/access'
import { useCoachAccess } from '@/lib/coach/access'
import { hasWaitingAnswers } from '@/lib/coach/queue-session'
import { useAnswerSender } from '@/lib/coach/use-answer-sender'
import { hasDrafts } from '@/lib/drafts'
import { useIdentityReset } from '@/lib/use-identity-reset'
import { cn } from '@/lib/utils'

const COACH_ITEMS: readonly ShellItem[] = [
  { href: '/', label: 'Sıra', icon: Inbox },
  { href: '/clients', label: 'Danışanlar', icon: Users },
  { href: '/announcements', label: 'Duyurular', icon: Megaphone },
  { href: '/users', label: 'Kullanıcı yönetimi', shortLabel: 'Kullanıcılar', icon: UserCog },
  { href: '/profile', label: 'Hesap', icon: User },
]

const CLIENT_PATHS: readonly string[] = ['/', '/profile', '/verilerim']

export function SiteFrame({ children }: { children: ReactNode }): JSX.Element {
  const pathname = usePathname()
  const access = useCoachAccess()
  const account = useClientAccount()
  const { data: session } = useSession()
  const switches = useIdentityReset()
  useAnswerSender(access === 'coach' ? (session?.user.id ?? null) : null)

  const isCoach = access === 'coach' || access === 'locked' || access === 'error'

  // Asks before the page closes. It must not send anything itself: the user can still stay,
  // and after a reload the stored answers of a coach leave on their own.
  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent): void {
      if (hasWaitingAnswers() || hasDrafts()) event.preventDefault()
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [])

  // The own activity record belongs to the account.
  const section = pathname === '/verilerim' ? '/profile' : pathname
  const active = COACH_ITEMS.find((item) => item.href === section)
  const footer = <ShellControls className={cn(railControl, 'hover:bg-brand-fg/15')} />
  const nav =
    isCoach && active ? (
      <ShellNav label="Koç paneli" items={COACH_ITEMS} activeHref={active.href} footer={footer} />
    ) : access === 'client' && account === 'active' && CLIENT_PATHS.includes(pathname) ? (
      <ClientNav footer={footer} />
    ) : null

  // Almost everyone who opens these pages gets a rail. Reading the session is local, so a
  // signed-out visitor is on the way to the sign-in page before the empty one is noticed.
  const isOpening =
    active !== undefined && (access === 'loading' || (access === 'client' && account === 'loading'))

  // The account pages stay open for a passive client, who has no sections: without this there
  // would be no way out. The first page has its own sign-out.
  const isStranded =
    access === 'client' &&
    account === 'passive' &&
    pathname !== '/' &&
    CLIENT_PATHS.includes(pathname)

  return (
    <AppShell nav={nav ?? (isOpening ? <ShellPlaceholder /> : null)}>
      {(nav ?? isOpening) && pathname === '/profile' ? (
        <div className="flex gap-2 px-4 pt-4 md:hidden">
          <ShellControls className={cn(buttonOutline, 'flex-1')} />
        </div>
      ) : null}
      {isStranded ? (
        <div className="mx-auto flex w-full max-w-4xl flex-wrap gap-2 px-4 pt-4 md:px-8">
          <Link href="/" className={buttonOutline}>
            Ana sayfa
          </Link>
          <ShellControls className={buttonOutline} />
        </div>
      ) : null}
      <Fragment key={switches}>{children}</Fragment>
    </AppShell>
  )
}
