'use client'

// Guard shared by every coach page. The rules behind it live in the database; this only sends
// people to the screen that is meant for them.

import { useRouter } from 'next/navigation'
import type { JSX, ReactNode } from 'react'
import { Suspense, useEffect } from 'react'

import { MfaCheckFailed } from '@/components/coach/MfaCheckFailed'
import { CoachMfaGate } from '@/components/security/CoachMfaGate'
import { PageLoader } from '@/components/ui/PageLoader'
import { useCoachAccess } from '@/lib/coach/access'

export function CoachPage({ children }: { children: ReactNode }): JSX.Element {
  const router = useRouter()
  const access = useCoachAccess()

  useEffect(() => {
    if (access === 'signed-out') router.replace('/login')
    if (access === 'client') router.replace('/')
  }, [access, router])

  if (access === 'error') return <MfaCheckFailed />

  return (
    <>
      {access === 'locked' || access === 'coach' ? <CoachMfaGate /> : null}
      {access === 'coach' ? (
        <Suspense fallback={<PageLoader />}>{children}</Suspense>
      ) : (
        <PageLoader />
      )}
    </>
  )
}
