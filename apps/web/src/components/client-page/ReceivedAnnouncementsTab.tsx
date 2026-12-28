'use client'

import Link from 'next/link'
import type { JSX } from 'react'

import { useNotifications } from '@repo/api-client'

import { QueryState, SkeletonText, buttonOutline } from '@/components/ui'
import { capitalize, formatWhen } from '@/lib/format'

const RANGE_DAYS = 30

/** What reached this client lately, and whether they opened it. */
export function ReceivedAnnouncementsTab({
  clientId,
  now,
}: {
  clientId: string
  now: Date
}): JSX.Element {
  const query = useNotifications(clientId, { sinceDays: RANGE_DAYS })
  const items = query.data ?? []

  return (
    <section aria-labelledby="received-title" className="max-w-3xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="received-title" className="text-20 font-bold text-fg">
          Son {RANGE_DAYS} günün duyuruları
        </h2>
        <Link href={`/announcements?to=${clientId}`} className={buttonOutline}>
          Duyuru yaz
        </Link>
      </div>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
        skeleton={<SkeletonText lines={5} />}
      >
        {items.length === 0 ? (
          <p className="py-6 text-base text-fg">Bu sürede duyuru almadı.</p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {items.map((item) => (
              <li key={item.id} className="space-y-1 py-4 text-base">
                {item.title ? <h3 className="font-bold text-fg">{item.title}</h3> : null}
                <p className="max-w-prose [overflow-wrap:anywhere] whitespace-pre-line text-fg">
                  {item.message}
                </p>
                <p className="text-sm text-fg-muted">
                  {capitalize(formatWhen(item.created_at, now))},{' '}
                  {item.is_read ? 'okudu' : 'henüz okumadı'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </section>
  )
}
