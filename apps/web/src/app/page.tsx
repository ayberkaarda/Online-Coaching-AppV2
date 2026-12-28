'use client'

// `/` is the first stop after every sign-in: the work queue for the coach, the client's own
// home for everybody else. The role comes from the database, so the choice is made here and
// not in the proxy (ADR-0025).

import { useRouter } from 'next/navigation'
import type { JSX } from 'react'
import { useEffect } from 'react'

import { ClientHome } from '@/components/client/ClientHome'
import { CoachPage } from '@/components/coach/CoachPage'
import { MfaCheckFailed } from '@/components/coach/MfaCheckFailed'
import { QueueScreen } from '@/components/queue/QueueScreen'
import { PageLoader } from '@/components/ui/PageLoader'
import { useCoachAccess } from '@/lib/coach/access'

export default function HomePage(): JSX.Element {
  const router = useRouter()
  const access = useCoachAccess()

  useEffect(() => {
    if (access === 'signed-out') router.replace('/login')
  }, [access, router])

  if (access === 'client') return <ClientHome />
  if (access === 'loading' || access === 'signed-out') return <PageLoader />
  if (access === 'error') return <MfaCheckFailed />
  return (
    <CoachPage>
      <QueueScreen />
    </CoachPage>
  )
}
