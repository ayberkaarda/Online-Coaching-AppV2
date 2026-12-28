'use client'

// The coach's home: everything that waits for a decision, oldest first, and the item that is
// being worked on beside it. Which item is open lives in the URL.

import type { JSX } from 'react'
import { useState } from 'react'

import { useCoachQueue, useProfiles, type CoachQueueItem } from '@repo/api-client'

import { OutgoingBar } from '@/components/queue/OutgoingBar'
import { QueueDetail } from '@/components/queue/QueueDetail'
import { QueueEmpty } from '@/components/queue/QueueEmpty'
import { QueueList } from '@/components/queue/QueueList'
import { Skeleton } from '@/components/ui'
import {
  countByKind,
  groupQueue,
  itemId,
  nextAfter,
  parseFilter,
  type QueueFilter,
} from '@/lib/coach/queue'
import { postpone, undoAnswer, useQueueSession } from '@/lib/coach/queue-session'
import { useUrlParams } from '@/lib/url-params'
import { useNow } from '@/lib/use-now'
import { cn } from '@/lib/utils'

export function QueueScreen(): JSX.Element {
  const [params, setParams] = useUrlParams()
  const now = useNow()
  const queueQuery = useCoachQueue()
  const { data: profiles } = useProfiles()
  const session = useQueueSession()
  // Set only when an action moved the coach here, so focus never jumps on a plain page load.
  const [focusId, setFocusId] = useState<string | null>(null)

  const filter = parseFilter(params.get('kind'))
  const openId = params.get('item')

  const waiting = (queueQuery.data ?? []).filter(
    (item) =>
      !session.finished.some((done) => done.key === item.key) &&
      !session.answers.some((answer) => answer.id === itemId(item) && answer.status !== 'failed')
  )
  const shown = filter === 'all' ? waiting : waiting.filter((item) => item.kind === filter)
  const groups = groupQueue(shown, session.postponed, now)
  const ordered = groups.flatMap((group) => group.items)

  // Wide screens always show work; phones show the list until an item is opened.
  const opened = ordered.find((item) => itemId(item) === openId)
  const selected = opened ?? ordered[0]
  const selectedId = selected ? itemId(selected) : null

  const busyClients = new Set(waiting.map((item) => item.clientId))
  const calmClients = (profiles ?? []).filter(
    (profile) => profile.role === 'client' && profile.is_active && !busyClients.has(profile.id)
  ).length

  function open(item: CoachQueueItem, viaAction = false): void {
    setFocusId(viaAction ? itemId(item) : null)
    setParams({ item: itemId(item) }, viaAction ? 'replace' : 'push')
  }

  function goToNext(id: string): void {
    const next = nextAfter(ordered, id)
    if (next) open(next, true)
    else setParams({ item: null }, 'replace')
  }

  function changeFilter(next: QueueFilter): void {
    setFocusId(null)
    setParams({ kind: next === 'all' ? null : next, item: null }, 'replace')
  }

  function undo(id: string): void {
    if (!undoAnswer(id)) return
    setFocusId(id)
    // The item may not belong to the current filter.
    const isHidden = filter !== 'all' && filter !== id.split(':')[0]
    setParams({ item: id, ...(isHidden ? { kind: null } : {}) }, 'replace')
  }

  const isDone = queueQuery.isSuccess && waiting.length === 0

  return (
    <main id="main-content" className="md:flex md:h-dvh">
      <div
        className={cn(
          'flex min-h-0 flex-col md:w-80 md:shrink-0 md:border-r md:border-border xl:w-[372px]',
          (opened || isDone) && 'max-md:hidden'
        )}
      >
        <QueueList
          now={now}
          groups={groups}
          counts={countByKind(waiting)}
          total={waiting.length}
          filter={filter}
          onFilterChange={changeFilter}
          selectedId={selectedId}
          onOpen={(item) => open(item)}
          onUndo={undo}
          calmClients={calmClients}
          query={queueQuery}
        />
      </div>

      <div
        className={cn('min-w-0 flex-1 md:overflow-y-auto', !opened && !isDone && 'max-md:hidden')}
      >
        {isDone ? (
          <QueueEmpty finished={session.finished} />
        ) : selected ? (
          <QueueDetail
            key={itemId(selected)}
            item={selected}
            now={now}
            queue={waiting}
            focusOnMount={focusId === selectedId}
            onBack={() => setParams({ item: null }, 'replace')}
            onDone={() => goToNext(itemId(selected))}
            onPostpone={
              ordered.length > 1
                ? () => {
                    goToNext(itemId(selected))
                    postpone(itemId(selected))
                  }
                : null
            }
            refreshQueue={async () => (await queueQuery.refetch()).data ?? []}
          />
        ) : queueQuery.isLoading ? (
          <div className="space-y-4 p-8" aria-hidden="true">
            <Skeleton className="h-9 w-56" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-[45dvh] w-full max-w-2xl" />
          </div>
        ) : null}
      </div>

      {session.answers.some((answer) => answer.status !== 'failed') ? (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-border bg-surface-raised px-5 py-1 md:hidden">
          <OutgoingBar onUndo={undo} />
        </div>
      ) : null}
    </main>
  )
}
