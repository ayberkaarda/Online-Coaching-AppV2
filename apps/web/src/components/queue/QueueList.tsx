'use client'

import { Camera, ClipboardCheck, MessageCircle, Moon, WifiOff, type LucideIcon } from 'lucide-react'
import type { JSX } from 'react'

import type { CoachQueueItem, CoachQueueKind } from '@repo/api-client'

import { OutgoingBar } from '@/components/queue/OutgoingBar'
import { ChipFilter, QueryState, Skeleton } from '@/components/ui'
import {
  KIND_LABELS,
  QUEUE_KINDS,
  describeItem,
  itemId,
  waitingLabel,
  type QueueFilter,
  type QueueGroup,
} from '@/lib/coach/queue'
import { useQueueSession } from '@/lib/coach/queue-session'
import { formatWeekday } from '@/lib/format'
import { useOnline } from '@/lib/use-online'
import { cn } from '@/lib/utils'

export const KIND_ICONS: Record<CoachQueueKind, LucideIcon> = {
  form: Camera,
  approval: ClipboardCheck,
  message: MessageCircle,
  silent: Moon,
}

const EMPTY_FILTER: Record<QueueFilter, string> = {
  all: 'Bekleyen iş yok.',
  form: 'Bekleyen form yok.',
  approval: 'Onay bekleyen program yok.',
  message: 'Cevap bekleyen mesaj yok.',
  silent: 'Sessizleşen danışan yok.',
}

export interface QueueListProps {
  now: Date
  groups: readonly QueueGroup[]
  counts: Record<CoachQueueKind, number>
  total: number
  filter: QueueFilter
  onFilterChange: (filter: QueueFilter) => void
  selectedId: string | null
  onOpen: (item: CoachQueueItem) => void
  onUndo: (id: string) => void
  calmClients: number
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }
}

export function QueueList({
  now,
  groups,
  counts,
  total,
  filter,
  onFilterChange,
  selectedId,
  onOpen,
  onUndo,
  calmClients,
  query,
}: QueueListProps): JSX.Element {
  const online = useOnline()
  const { answers } = useQueueSession()
  const isOutgoing = answers.some((answer) => answer.status !== 'failed')
  // A failed refresh must not hide the work that is already on screen.
  const hasItems = total > 0

  return (
    <>
      <header className="space-y-3 px-5 pt-5 pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h1 className="text-31 font-extrabold text-fg">
            {query.isLoading || (query.isError && !hasItems)
              ? 'Sıra'
              : hasItems
                ? `${total} iş bekliyor`
                : 'Sıra bitti'}
          </h1>
          <p className="text-sm text-fg-muted">{formatWeekday(now)}</p>
        </div>
        <ChipFilter
          label="İş türü"
          value={filter}
          onChange={onFilterChange}
          options={[
            { value: 'all', label: 'Hepsi' },
            ...QUEUE_KINDS.map((kind) => ({
              value: kind,
              label: KIND_LABELS[kind],
              count: counts[kind],
            })),
          ]}
        />
        {!online ? (
          <p role="status" className="flex gap-2 text-sm text-fg-muted">
            <WifiOff aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            Bağlantı yok, liste eski olabilir. Yanıtların bağlantı gelince gider; bu sekmeyi açık
            tut.
          </p>
        ) : query.isError && hasItems ? (
          <p role="alert" className="text-sm text-danger">
            Liste yenilenemedi.{' '}
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="font-bold underline underline-offset-2"
            >
              Yeniden dene
            </button>
          </p>
        ) : null}
      </header>

      <div
        className={cn(
          'min-h-0 flex-1 pb-4 md:overflow-y-auto',
          // Rows run edge to edge; everything else keeps the page margin.
          groups.length === 0 && 'px-5'
        )}
      >
        <QueryState
          isLoading={query.isLoading}
          isError={query.isError && !hasItems}
          error={query.error}
          onRetry={() => void query.refetch()}
          skeleton={<ListSkeleton />}
        >
          {groups.length === 0 ? (
            <p className="py-4 text-base text-fg-muted">{EMPTY_FILTER[filter]}</p>
          ) : (
            groups.map((group) => (
              <section key={group.id} aria-labelledby={`queue-${group.id}`} className="pt-3">
                <h2
                  id={`queue-${group.id}`}
                  className="px-5 pb-1 text-sm leading-6 font-bold text-fg-muted"
                >
                  {group.title}
                </h2>
                <ul>
                  {group.items.map((item) => (
                    <QueueRow
                      key={itemId(item)}
                      item={item}
                      now={now}
                      isSelected={itemId(item) === selectedId}
                      onOpen={() => onOpen(item)}
                    />
                  ))}
                </ul>
              </section>
            ))
          )}
        </QueryState>
      </div>

      <footer className="border-t border-border px-5 py-2 text-sm max-md:hidden">
        {isOutgoing ? (
          <OutgoingBar onUndo={onUndo} />
        ) : (
          <p className="py-2 text-fg">{calmClients} danışan yolunda, iş yok</p>
        )}
      </footer>
    </>
  )
}

interface QueueRowProps {
  item: CoachQueueItem
  now: Date
  isSelected: boolean
  onOpen: () => void
}

function QueueRow({ item, now, isSelected, onOpen }: QueueRowProps): JSX.Element {
  const Icon = KIND_ICONS[item.kind]
  // A phone shows the list or the item, never both, so nothing is "current" there.
  const muted = isSelected ? 'text-fg-muted md:text-brand-fg' : 'text-fg-muted'

  return (
    <li className="[contain-intrinsic-size:auto_62px] [content-visibility:auto]">
      <button
        type="button"
        onClick={onOpen}
        aria-current={isSelected ? 'true' : undefined}
        className={cn(
          'flex w-full items-start gap-3 px-5 py-2.5 text-left -outline-offset-4 active:bg-surface-sunken',
          isSelected
            ? 'focus-visible:outline-brand-fg md:bg-brand md:text-brand-fg md:active:bg-brand'
            : 'hover:bg-surface-sunken'
        )}
      >
        <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-base leading-snug font-bold [overflow-wrap:anywhere]">
            {item.clientName}
          </span>
          <span className={cn('block truncate text-sm', muted)}>{describeItem(item, now)}</span>
        </span>
        <span className={cn('shrink-0 pt-0.5 font-mono text-sm whitespace-nowrap', muted)}>
          {waitingLabel(item.waitingSince, now)}
        </span>
      </button>
    </li>
  )
}

function ListSkeleton(): JSX.Element {
  return (
    <div role="status" className="space-y-5 pt-4">
      <span className="sr-only">Yükleniyor</span>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex gap-3">
          <Skeleton className="h-5 w-5" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  )
}
