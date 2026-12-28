'use client'

import type { JSX } from 'react'

import { useSendMessage, useSession } from '@repo/api-client'

import { AnswerBox } from '@/components/queue/AnswerBox'
import type { QueueItemProps } from '@/components/queue/QueueDetail'
import { recordActivityEvent } from '@/lib/activity/emit'
import { itemId } from '@/lib/coach/queue'
import { scheduleAnswer } from '@/lib/coach/queue-session'
import { calendarDaysAgo, firstName } from '@/lib/format'

export function SilentDetail({ item, now, onDone, onPostpone }: QueueItemProps): JSX.Element {
  const { data: session } = useSession()
  const userId = session?.user.id
  const sendMessage = useSendMessage()

  function send(text: string): void {
    if (!userId) return
    scheduleAnswer({
      id: itemId(item),
      key: item.key,
      kind: item.kind,
      clientId: item.clientId,
      clientName: item.clientName,
      run: async () => {
        await sendMessage.mutateAsync({
          senderId: userId,
          receiverId: item.clientId,
          clientId: item.clientId,
          message: text,
        })
        recordActivityEvent('message_sent')
      },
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
