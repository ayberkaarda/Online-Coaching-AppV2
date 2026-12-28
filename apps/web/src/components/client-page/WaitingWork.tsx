// What this client is waiting for. Only the first item is open: the number of items is unknown
// until the queue answers, and a list of any length would push the page down when it does.

import Link from 'next/link'
import type { JSX, ReactNode } from 'react'
import { useState } from 'react'

import type { CoachQueueItem } from '@repo/api-client'

import { KIND_ICONS } from '@/components/queue/QueueList'
import { Skeleton, buttonOutline, buttonPrimary, buttonQuiet } from '@/components/ui'
import { describeItem, itemId } from '@/lib/coach/queue'
import { capitalize, formatWhen } from '@/lib/format'
import { cn } from '@/lib/utils'

const TEXT = {
  form: { title: 'Form check yanıt bekliyor.', action: 'Formu aç' },
  approval: { title: 'Program onay bekliyor.', action: 'Programı aç' },
  message: { title: 'Cevap bekleyen mesaj var.', action: 'Mesajı aç' },
  silent: { title: 'Bir süredir sessiz.', action: 'Sırada aç' },
} as const

/** Height of one closed row, for the skeleton too: stacked on a phone, one line from `sm` on. */
const ROW_HEIGHT = 'min-h-34 sm:min-h-17'
const ROW =
  'flex flex-col justify-center gap-3 rounded-control bg-surface-sunken p-3 pl-4 text-base text-fg sm:flex-row sm:items-center sm:gap-4'

/** What the title does not say yet. */
function detailOf(item: CoachQueueItem, now: Date): string {
  if (item.kind === 'silent') return `${capitalize(describeItem(item, now))}.`
  const when = capitalize(formatWhen(item.waitingSince, now))
  return item.kind === 'message' ? `${when}: ${describeItem(item, now)}` : `${when} geldi.`
}

export interface WaitingWorkProps {
  now: Date
  /** Undefined until the queue is known. */
  items: readonly CoachQueueItem[] | undefined
  isUnknown: boolean
  suggestionCount: number
  isLoadingSuggestions: boolean
  onOpenSuggestions: () => void
}

export function WaitingWork({
  now,
  items,
  isUnknown,
  suggestionCount,
  isLoadingSuggestions,
  onOpenSuggestions,
}: WaitingWorkProps): JSX.Element {
  const [isOpen, setIsOpen] = useState(false)

  if (isUnknown) {
    return (
      <p role="alert" className="flex min-h-17 items-center text-base text-fg">
        Bekleyen işler okunamadı. Sıra ekranından yeniden dene.
      </p>
    )
  }
  if (!items || isLoadingSuggestions) return <Skeleton className={cn('w-full', ROW_HEIGHT)} />

  const total = items.length + (suggestionCount > 0 ? 1 : 0)
  if (total === 0) {
    return (
      <p className="flex min-h-17 items-center rounded-control bg-surface-sunken px-4 text-base text-fg">
        Bu danışan için bekleyen iş yok.
      </p>
    )
  }

  const more =
    total > 1 ? (
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((value) => !value)}
        className={buttonQuiet}
      >
        {isOpen ? 'Daha az' : `${total - 1} iş daha`}
      </button>
    ) : null

  const rows: ReactNode[] = items.map((item, index) => {
    const Icon = KIND_ICONS[item.kind]
    const text = TEXT[item.kind]
    return (
      <li key={item.key} className={cn(ROW, ROW_HEIGHT)}>
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
          <p className="min-w-0 flex-1">
            <strong className="block font-bold">{text.title}</strong>
            <span className="block truncate text-fg-muted">{detailOf(item, now)}</span>
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {index === 0 ? more : null}
          <Link
            href={`/?item=${encodeURIComponent(itemId(item))}`}
            className={cn(index === 0 ? buttonPrimary : buttonOutline, 'order-first sm:order-none')}
          >
            {text.action}
          </Link>
        </div>
      </li>
    )
  })
  if (suggestionCount > 0) {
    rows.push(
      <li key="suggestions" className={cn(ROW, ROW_HEIGHT)}>
        <p className="min-w-0 flex-1">{suggestionCount} hareket için ağırlık önerisi var.</p>
        <button
          type="button"
          onClick={onOpenSuggestions}
          className={cn(buttonOutline, 'self-start sm:self-auto')}
        >
          Önerilere bak
        </button>
      </li>
    )
  }

  return <ul className="space-y-2">{isOpen ? rows : rows[0]}</ul>
}
