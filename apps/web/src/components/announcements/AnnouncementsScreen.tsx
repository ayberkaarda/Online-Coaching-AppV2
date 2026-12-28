'use client'

import type { JSX } from 'react'

import { useProfiles } from '@repo/api-client'

import { NotificationForm } from '@/components/NotificationForm'
import { SentList } from '@/components/announcements/SentList'
import { QueryState, Skeleton } from '@/components/ui'
import { useUrlParams } from '@/lib/url-params'
import { useNow } from '@/lib/use-now'

/** Write to one client or to everybody; `?to=<id>` opens with that client chosen. */
export function AnnouncementsScreen(): JSX.Element {
  const [params] = useUrlParams()
  const now = useNow()
  const profilesQuery = useProfiles()
  const profiles = profilesQuery.data ?? []
  const target = profiles.find((profile) => profile.id === params.get('to'))?.id

  return (
    <main id="main-content" className="max-w-6xl px-5 pt-5 pb-12 md:px-8">
      <h1 className="text-31 font-extrabold text-fg">Duyurular</h1>
      <div className="mt-6 grid items-start gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <QueryState
          isLoading={profilesQuery.isLoading}
          isError={profilesQuery.isError}
          error={profilesQuery.error}
          onRetry={() => void profilesQuery.refetch()}
          skeleton={<Skeleton className="h-[26.125rem] w-full" />}
        >
          <NotificationForm key={target} clients={profiles} initialTarget={target} />
        </QueryState>
        <SentList profiles={profiles} now={now} />
      </div>
    </main>
  )
}
