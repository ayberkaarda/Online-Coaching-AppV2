'use client'

// Puts the coach sections around the pages. It sits in the root layout, so the rail stays
// where it is while the page beside it changes. Client pages pass through untouched.

import { Inbox, LogOut, Megaphone, Moon, Sun, User, UserCog, Users } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import type { JSX, ReactNode } from 'react'
import { useEffect, useRef } from 'react'

import { useSession, useSignOut } from '@repo/api-client'

import { AppShell, ShellNav, railControl, type ShellItem } from '@/components/shell/AppShell'
import { useThemeSwitch } from '@/components/ThemeToggle'
import { buttonOutline } from '@/components/ui/controls'
import { useCoachAccess } from '@/lib/coach/access'
import { flushAnswers, hasWaitingAnswers, resetQueueSession } from '@/lib/coach/queue-session'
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

  async function handleSignOut(): Promise<void> {
    // Answers in their undo window still need the session.
    await flushAnswers()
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
        disabled={signOut.isPending}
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
  const userId = session?.user.id
  const lastUserId = useRef(userId)

  useEffect(() => {
    if (lastUserId.current && lastUserId.current !== userId) resetQueueSession()
    lastUserId.current = userId
  }, [userId])

  // A closing page gets one last chance to send what is still in its undo window.
  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent): void {
      if (!hasWaitingAnswers()) return
      event.preventDefault()
      void flushAnswers()
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [])

  const isCoach = access === 'coach' || access === 'locked'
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
      {children}
    </AppShell>
  )
}
