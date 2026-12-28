'use client'

import type { JSX } from 'react'

import { AnswerBox } from '@/components/queue/AnswerBox'
import type { QueueItemProps } from '@/components/queue/QueueDetail'
import { itemId } from '@/lib/coach/queue'
import { scheduleAnswer } from '@/lib/coach/queue-session'
import { calendarDaysAgo, firstName } from '@/lib/format'

export function SilentDetail({ item, now, onDone, onPostpone }: QueueItemProps): JSX.Element {
  function send(text: string): void {
    scheduleAnswer({
      id: itemId(item),
      key: item.key,
      kind: item.kind,
      clientId: item.clientId,
      clientName: item.clientName,
      work: { type: 'message', messageId: crypto.randomUUID(), text, seenIds: [] },
    })
    onDone()
  }

  return (
    <div className="space-y-6">
      <p className="max-w-prose text-20 text-fg">
        <strong className="font-extrabold">{calendarDaysAgo(item.waitingSince, now)} gündür</strong>{' '}
        kayıt girmedi.
      </p>
      <AnswerBox
        id={itemId(item)}
        label={`${firstName(item.clientName)} için mesajın`}
        placeholder="Kısa bir hal hatır yeter."
        onSend={send}
        onPostpone={onPostpone}
      />
    </div>
  )
}
