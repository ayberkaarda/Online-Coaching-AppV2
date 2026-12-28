'use client'

// Puts the coach sections around the pages. It sits in the root layout, so the rail stays
// where it is while the page beside it changes. Client pages pass through untouched.

import { Inbox, LogOut, Megaphone, Moon, Sun, User, UserCog, Users } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { usePathname, useRouter } from 'next/navigation'
import type { JSX, ReactNode } from 'react'
import { Fragment, useEffect, useState } from 'react'

import { useSession, useSignOut } from '@repo/api-client'

import { AppShell, ShellNav, railControl, type ShellItem } from '@/components/shell/AppShell'
import { useThemeSwitch } from '@/components/ThemeToggle'
import { buttonOutline } from '@/components/ui/controls'
import { useCoachAccess } from '@/lib/coach/access'
import { hasWaitingAnswers } from '@/lib/coach/queue-session'
import { confirmSignOut } from '@/lib/coach/sign-out'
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

function ShellControls({ className }: { className: string }): JSX.Element {
  const router = useRouter()
  const signOut = useSignOut()
  const theme = useThemeSwitch()
  const queryClient = useQueryClient()
  const [isSettling, setIsSettling] = useState(false)

  async function handleSignOut(): Promise<void> {
    setIsSettling(true)
    const isLeaving = await confirmSignOut(queryClient)
    setIsSettling(false)
    if (!isLeaving) return
    signOut.mutate(undefined, { onSuccess: () => router.push('/login') })
  }

  return (
    <>
      <button
        type="button"
        onClick={theme.toggle}
        aria-label={theme.mounted && theme.isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
        className={className}
      >
        {theme.mounted && theme.isDark ? (
          <Sun aria-hidden="true" className="h-6 w-6 shrink-0" />
        ) : (
          <Moon aria-hidden="true" className="h-6 w-6 shrink-0" />
        )}
        {theme.mounted && theme.isDark ? 'Açık tema' : 'Koyu tema'}
      </button>
      <button
        type="button"
        onClick={() => void handleSignOut()}
        disabled={isSettling || signOut.isPending}
        aria-busy={isSettling || signOut.isPending}
        className={className}
      >
        <LogOut aria-hidden="true" className="h-6 w-6 shrink-0" />
        Çıkış yap
      </button>
    </>
  )
}

export function CoachFrame({ children }: { children: ReactNode }): JSX.Element {
  const pathname = usePathname()
  const access = useCoachAccess()
  const { data: session } = useSession()
  const switches = useIdentityReset()
  useAnswerSender(access === 'coach' ? (session?.user.id ?? null) : null)

  const isCoach = access === 'coach' || access === 'locked' || access === 'error'

  // Asks before the page closes. It must not send anything itself: the coach can still stay,
  // and after a reload the stored answers leave on their own.
  useEffect(() => {
    if (!isCoach) return
    function handleBeforeUnload(event: BeforeUnloadEvent): void {
      if (hasWaitingAnswers() || hasDrafts()) event.preventDefault()
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isCoach])

  const active = COACH_ITEMS.find((item) => item.href === pathname)
  const nav =
    isCoach && active ? (
      <ShellNav
        label="Koç paneli"
        items={COACH_ITEMS}
        activeHref={active.href}
        footer={<ShellControls className={cn(railControl, 'hover:bg-brand-fg/15')} />}
      />
    ) : null

  return (
    <AppShell nav={nav}>
      {nav && pathname === '/profile' ? (
        <div className="flex gap-2 px-4 pt-4 md:hidden">
          <ShellControls className={cn(buttonOutline, 'flex-1')} />
        </div>
      ) : null}
      <Fragment key={switches}>{children}</Fragment>
    </AppShell>
  )
}
