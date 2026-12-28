'use client'

import type { JSX } from 'react'
import { useState } from 'react'

import { useSentNotifications } from '@repo/api-client'
import type { Profile } from '@repo/types'

import { QueryState, SkeletonText, buttonOutline } from '@/components/ui'
import { nameOf } from '@/lib/coach/clients'
import { groupSentNotifications, type SentNotification } from '@/lib/coach/sent-notifications'
import { capitalize, formatWhen } from '@/lib/format'

const PAGE = 10

/** "24 danışana, 13 kişi okudu" or "Elif Şahin, okudu". */
function describeReaders(item: SentNotification, profiles: readonly Profile[]): string {
  if (item.clientIds.length > 1) {
    return `${item.clientIds.length} danışana, ${item.readCount} kişi okudu`
  }
  const profile = profiles.find((candidate) => candidate.id === item.clientIds[0])
  return `${profile ? nameOf(profile) : 'Silinmiş danışan'}, ${item.readCount > 0 ? 'okudu' : 'henüz okumadı'}`
}

export function SentList({
  profiles,
  now,
}: {
  profiles: readonly Profile[]
  now: Date
}): JSX.Element {
  const query = useSentNotifications()
  const [visible, setVisible] = useState(PAGE)
  const items = groupSentNotifications(query.data ?? [])

  return (
    <section aria-labelledby="sent-title" className="min-w-0 space-y-3">
      <h2 id="sent-title" className="text-20 font-bold text-fg">
        Son gönderilenler
      </h2>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
        skeleton={<SkeletonText lines={8} />}
      >
        {items.length === 0 ? (
          <p className="border-t border-border py-6 text-base text-fg">
            Henüz bir şey göndermedin.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-border border-y border-border">
              {items.slice(0, visible).map((item) => (
                <li key={item.key} className="space-y-1 py-4 text-base">
                  {item.title ? (
                    <h3 className="font-bold [overflow-wrap:anywhere] text-fg">{item.title}</h3>
                  ) : null}
                  <p className="line-clamp-4 max-w-prose [overflow-wrap:anywhere] whitespace-pre-line text-fg">
                    {item.message}
                  </p>
                  <p className="text-sm text-fg-muted">
                    {capitalize(formatWhen(item.createdAt, now))}. {describeReaders(item, profiles)}
                  </p>
                </li>
              ))}
            </ul>
            {items.length > visible ? (
              <button
                type="button"
                onClick={() => setVisible((count) => count + PAGE)}
                className={buttonOutline}
              >
                Daha eskileri göster
              </button>
            ) : null}
          </>
        )}
      </QueryState>
    </section>
  )
}
