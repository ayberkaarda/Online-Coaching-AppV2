'use client'

// The open item: who it is about, what they sent, the answer, and what the coach needs to
// know about the client beside it.

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import type { JSX } from 'react'
import { useEffect, useRef } from 'react'

import type { CoachQueueItem, CoachQueueKind } from '@repo/api-client'

import { ApprovalDetail } from '@/components/queue/ApprovalDetail'
import { ClientContext } from '@/components/queue/ClientContext'
import { FormDetail } from '@/components/queue/FormDetail'
import { MessageDetail } from '@/components/queue/MessageDetail'
import { SilentDetail } from '@/components/queue/SilentDetail'
import { buttonOutline } from '@/components/ui'
import { formatDayMonth, formatWhen } from '@/lib/format'
import { cn } from '@/lib/utils'

/** What the four kinds of work need from the screen around them. */
export interface QueueItemProps {
  item: CoachQueueItem
  now: Date
  /** The item was answered; open the next one. */
  onDone: () => void
  /** null when there is nothing else to do first. */
  onPostpone: (() => void) | null
}

export interface QueueDetailProps extends QueueItemProps {
  /** Everything that waits, to show what else this client needs. */
  queue: readonly CoachQueueItem[]
  focusOnMount: boolean
  onBack: () => void
  refreshQueue: () => Promise<readonly CoachQueueItem[]>
}

/** The tab of the client page that belongs to the item. */
const CLIENT_TAB: Record<CoachQueueKind, string> = {
  form: 'formCheck',
  approval: 'workout',
  message: 'messages',
  silent: 'overview',
}

function describeOpenItem(item: CoachQueueItem, now: Date): string {
  const when = formatWhen(item.waitingSince, now)
  switch (item.kind) {
    case 'form':
      return `Form check, ${when}`
    case 'approval':
      return `Program taslağı, ${when}`
    case 'message':
      return item.itemCount > 1
        ? `${item.itemCount} okunmamış mesaj, ilki ${when}`
        : `Okunmamış mesaj, ${when}`
    case 'silent':
      return `Son kayıt ${formatDayMonth(item.waitingSince, now)}`
  }
}

export function QueueDetail({
  item,
  now,
  queue,
  focusOnMount,
  onBack,
  onDone,
  onPostpone,
  refreshQueue,
}: QueueDetailProps): JSX.Element {
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)

  // After "send and next" the keyboard should already be in the next answer. On touch
  // screens that would open the on-screen keyboard over the photos, so the heading gets it.
  useEffect(() => {
    if (!focusOnMount) return
    const answer = window.matchMedia('(pointer: fine)').matches
      ? rootRef.current?.querySelector('textarea')
      : null
    ;(answer ?? headingRef.current)?.focus({ preventScroll: true })
    rootRef.current?.scrollIntoView({ block: 'start' })
  }, [focusOnMount])

  const itemProps: QueueItemProps = { item, now, onDone, onPostpone }

  return (
    <div ref={rootRef} className="px-5 pt-2 pb-8 md:px-8 md:pt-5">
      <button
        type="button"
        onClick={onBack}
        className="mb-1 flex min-h-11 items-center gap-1.5 text-base font-bold text-accent md:hidden"
      >
        <ArrowLeft aria-hidden="true" className="h-5 w-5" />
        Sıra
      </button>

      <header className="mb-5 flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap">
        <div className="min-w-0">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-31 font-extrabold [overflow-wrap:anywhere] text-fg"
          >
            {item.clientName}
          </h2>
          <p className="mt-1 text-base text-fg-muted">{describeOpenItem(item, now)}</p>
        </div>
        <Link
          href={`/clients?client=${item.clientId}&tab=${CLIENT_TAB[item.kind]}`}
          className={cn(buttonOutline, 'shrink-0')}
        >
          Danışan sayfası
        </Link>
      </header>

      <div className="gap-9 min-[1200px]:flex">
        <div className="min-w-0 flex-1">
          {item.kind === 'form' ? <FormDetail {...itemProps} /> : null}
          {item.kind === 'approval' ? <ApprovalDetail {...itemProps} /> : null}
          {item.kind === 'message' ? (
            <MessageDetail {...itemProps} refreshQueue={refreshQueue} />
          ) : null}
          {item.kind === 'silent' ? <SilentDetail {...itemProps} /> : null}
        </div>
        <ClientContext
          clientId={item.clientId}
          now={now}
          others={queue.filter((other) => other.clientId === item.clientId && other !== item)}
        />
      </div>
    </div>
  )
}
