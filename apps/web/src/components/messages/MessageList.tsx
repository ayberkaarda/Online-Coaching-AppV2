'use client'

// The bubbles of one conversation, split by day. Purely visual: loading, sending and read
// receipts belong to the caller.

import { Check, CheckCheck, Info } from 'lucide-react'
import type { JSX, Ref } from 'react'

import { MessageAttachmentImage } from '@/components/messages/MessageAttachmentImage'
import { calendarDaysAgo, capitalize, formatClock, formatDayMonth } from '@/lib/format'
import { useNow } from '@/lib/use-now'
import { cn } from '@/lib/utils'
import { toLocalIsoDate } from '@repo/api-client/date'
import type { Message } from '@repo/types'

export interface MessageListProps {
  messages: readonly Message[]
  currentUserId: string | undefined
  /** Attached to every received bubble, for "seen" detection. */
  onReceivedRef?: Ref<HTMLLIElement>
}

const dayOf = (message: Message): string => toLocalIsoDate(new Date(message.created_at))

function dayLabel(iso: string, now: Date): string {
  const days = calendarDaysAgo(iso, now)
  return days === 0 ? 'Bugün' : days === 1 ? 'Dün' : capitalize(formatDayMonth(iso, now))
}

export function MessageList({
  messages,
  currentUserId,
  onReceivedRef,
}: MessageListProps): JSX.Element {
  const now = useNow()

  return (
    <ul className="space-y-2">
      {messages.map((msg, index) => {
        const previous = messages[index - 1]
        const startsDay = !previous || dayOf(previous) !== dayOf(msg)
        const isMe = msg.sender_id === currentUserId

        return (
          <li
            key={msg.id}
            data-message-id={msg.id}
            ref={msg.kind === 'system' || isMe ? undefined : onReceivedRef}
          >
            {startsDay ? (
              <p className="pt-3 pb-2 text-center text-sm font-bold text-fg-muted">
                {dayLabel(msg.created_at, now)}
              </p>
            ) : null}
            {msg.kind === 'system' ? (
              <p className="mx-auto flex w-fit items-center gap-1.5 px-3 py-1 text-center text-sm text-fg-muted">
                <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                {msg.message}
              </p>
            ) : (
              <div className={cn('flex', isMe ? 'justify-end' : 'justify-start')}>
                <div
                  className={cn(
                    'max-w-[85%] min-w-0 rounded-panel px-3 py-2 text-base',
                    isMe ? 'bg-brand text-brand-fg' : 'bg-surface-sunken text-fg'
                  )}
                >
                  <span className="sr-only">{isMe ? 'Sen: ' : 'Karşı taraf: '}</span>
                  {msg.attachment_path ? (
                    <div className="mb-2">
                      <MessageAttachmentImage
                        path={msg.attachment_path}
                        senderLabel={isMe ? 'Sen' : 'Karşı taraf'}
                      />
                    </div>
                  ) : null}
                  <p className="[overflow-wrap:anywhere] whitespace-pre-wrap">{msg.message}</p>
                  <span
                    className={cn(
                      'mt-0.5 flex items-center justify-end gap-1 font-mono text-xs',
                      isMe ? 'text-brand-fg/90' : 'text-fg-muted'
                    )}
                  >
                    {formatClock(msg.created_at)}
                    {isMe ? (
                      msg.read_at ? (
                        <>
                          <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="sr-only">Görüldü</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="sr-only">İletildi</span>
                        </>
                      )
                    ) : null}
                  </span>
                </div>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
