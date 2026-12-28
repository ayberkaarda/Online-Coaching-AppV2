'use client'

import { useRouter } from 'next/navigation'
import type { JSX, ReactNode } from 'react'
import { useEffect } from 'react'

import { useProfile, useSession } from '@repo/api-client'

import { AccountHeader } from '@/components/account/AccountHeader'
import { BodyMetrics } from '@/components/account/BodyMetrics'
import { ChangePassword } from '@/components/account/ChangePassword'
import { DeleteAccount } from '@/components/account/DeleteAccount'
import { LockedAccount } from '@/components/account/LockedAccount'
import { ActivityConsent } from '@/components/activity/ActivityConsent'
import { SecuritySection } from '@/components/security/SecuritySection'
import { Skeleton } from '@/components/ui'
import { useCoachAccess } from '@/lib/coach/access'
import { useHydrated } from '@/lib/use-hydrated'

function Page({ children }: { children: ReactNode }): JSX.Element {
  return (
    <main id="main-content" className="w-full max-w-4xl px-4 py-7 md:px-8 md:py-10">
      {children}
    </main>
  )
}

export default function ProfilePage(): JSX.Element {
  const router = useRouter()
  const hydrated = useHydrated()
  const { data: session, isLoading: isSessionLoading } = useSession()
  const userId = session?.user.id
  const profileQuery = useProfile(userId)
  const access = useCoachAccess()

  useEffect(() => {
    if (!isSessionLoading && !session) router.replace('/login')
  }, [isSessionLoading, session, router])

  const profile = profileQuery.data
  // A coach before the second step cannot read the profile. The retries of that query would only
  // keep the way out hidden.
  const isLocked = access === 'locked' && !profile
  if (!hydrated || isSessionLoading || !session || (profileQuery.isLoading && !isLocked)) {
    return (
      <Page>
        <div role="status" className="flex items-center gap-5 pb-7">
          <span className="sr-only">Yükleniyor</span>
          <Skeleton className="h-20 w-20 shrink-0 rounded-full" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-8 w-56 max-w-full" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
        <Skeleton className="h-60" />
      </Page>
    )
  }

  if (!profile) {
    return (
      <Page>
        <LockedAccount error={profileQuery.error} onRetry={() => void profileQuery.refetch()} />
      </Page>
    )
  }

  return (
    <Page>
      <AccountHeader profile={profile} email={session.user.email} />
      <div id="kunye" className="scroll-mt-8">
        <BodyMetrics profile={profile} />
      </div>
      <ChangePassword />
      {/* Here as well as in the locked view: clients can switch it on and a verified coach
          manages the devices. */}
      <div id="guvenlik" className="scroll-mt-8">
        <SecuritySection />
      </div>
      <div id="aktivite-kaydi" className="scroll-mt-8">
        <ActivityConsent userId={userId} recordHref="/verilerim" />
      </div>
      {/* Last on the page: hard to meet by accident, easy to find when looked for. The server
          refuses to delete the coach account, so the coach does not see it. */}
      {profile.role === 'coach' ? null : <DeleteAccount />}
    </Page>
  )
}
