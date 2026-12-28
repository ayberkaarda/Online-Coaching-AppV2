'use client'

// What the coach and the system told the client: the last 30 days, and anything older that was
// never read.

import type { JSX } from 'react'

import { useMarkNotificationRead, useNotifications } from '@repo/api-client'

import { PageHeading } from '@/components/client/PageHeading'
import { EmptyState, QueryState, SkeletonText, buttonOutline } from '@/components/ui'
import { capitalize, formatWhen } from '@/lib/format'

const RANGE_DAYS = 30

export function ClientNews({ clientId, now }: { clientId: string; now: Date }): JSX.Element {
  const recent = useNotifications(clientId, { sinceDays: RANGE_DAYS })
  const unread = useNotifications(clientId, { unreadOnly: true })
  const markRead = useMarkNotificationRead()

  const recentIds = new Set(recent.data?.map((item) => item.id))
  const items = [
    ...(recent.data ?? []),
    ...(unread.data ?? []).filter((item) => !recentIds.has(item.id)),
  ]

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeading title="Bildirimler" />
      <QueryState
        isLoading={recent.isLoading || unread.isLoading}
        isError={recent.isError || unread.isError}
        error={recent.error ?? unread.error}
        onRetry={() => {
          void recent.refetch()
          void unread.refetch()
        }}
        skeleton={<SkeletonText lines={6} />}
      >
        {items.length === 0 ? (
          <EmptyState
            title={`Son ${RANGE_DAYS} günde bildirim yok`}
            description="Koçun duyuru yazınca ya da programını değiştirince burada görünür."
          />
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 py-4 text-base text-fg"
              >
                <div className="min-w-0 flex-1 basis-64 space-y-1">
                  {item.title ? (
                    <h2 className="font-bold [overflow-wrap:anywhere]">{item.title}</h2>
                  ) : null}
                  <p className="max-w-prose [overflow-wrap:anywhere] whitespace-pre-line">
                    {item.message}
                  </p>
                  <p className="text-sm text-fg-muted">
                    {capitalize(formatWhen(item.created_at, now))}
                    {item.is_read ? '' : ', okunmadı'}
                  </p>
                </div>
                {item.is_read ? null : (
                  <button
                    type="button"
                    disabled={markRead.isPending}
                    onClick={() => markRead.mutate({ id: item.id, userId: clientId })}
                    aria-label={`${item.title ?? 'Bildirim'}, okundu işaretle`}
                    className={buttonOutline}
                  >
                    Okundu işaretle
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </div>
  )
}
