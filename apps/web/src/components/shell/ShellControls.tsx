'use client'

import { LogOut, Moon, Sun } from 'lucide-react'
import { useRouter } from 'next/navigation'
import type { JSX } from 'react'

import { useSignOut } from '@repo/api-client'

import { useThemeSwitch } from '@/components/ThemeToggle'
import { flushAnswers } from '@/lib/coach/queue-session'

/** Theme and sign-out, in the rail and at the top of the account page on phones. */
export function ShellControls({ className }: { className: string }): JSX.Element {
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
