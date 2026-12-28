'use client'

// Reading a message here does not mark it as read: it stays work until it is answered or the
// coach says it is done.

import { CheckCheck } from 'lucide-react'
import type { JSX } from 'react'
import { useEffect, useRef } from 'react'

import { useMarkConversationRead, useMessages, useSession } from '@repo/api-client'
import type { Message } from '@repo/types'

import { MessageList } from '@/components/messages/MessageList'
import { AnswerBox } from '@/components/queue/AnswerBox'
import type { QueueItemProps } from '@/components/queue/QueueDetail'
import { QueryState, SkeletonText, buttonOutline } from '@/components/ui'
import { itemId } from '@/lib/coach/queue'
import { finish, scheduleAnswer } from '@/lib/coach/queue-session'
import { firstName } from '@/lib/format'

/** Enough to follow the conversation; the client page has all of it. */
const VISIBLE_MESSAGES = 40

const isUnreadFor = (message: Message, userId: string | undefined): boolean =>
  message.receiver_id === userId && message.read_at === null

/** The end of the conversation, and further back when unread messages start earlier. */
function visiblePart(messages: readonly Message[], userId: string | undefined): Message[] {
  const firstUnread = messages.findIndex((message) => isUnreadFor(message, userId))
  const start = Math.max(0, messages.length - VISIBLE_MESSAGES)
  return messages.slice(firstUnread === -1 ? start : Math.min(start, firstUnread))
}

export function MessageDetail({ item, onDone, onPostpone }: QueueItemProps): JSX.Element {
  const { data: session } = useSession()
  const userId = session?.user.id
  const messagesQuery = useMessages(userId, item.clientId)
  const markRead = useMarkConversationRead(item.clientId)
  const listRef = useRef<HTMLDivElement | null>(null)

  const messages = visiblePart(messagesQuery.data ?? [], userId)
  const lastId = messages.at(-1)?.id

  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [lastId])

  function send(text: string): void {
    scheduleAnswer({
      id: itemId(item),
      key: item.key,
      kind: item.kind,
      clientId: item.clientId,
      clientName: item.clientName,
      work: {
        type: 'message',
        messageId: crypto.randomUUID(),
        text,
        // Only what is on screen now. A message that comes in later stays open work.
        seenIds: messages.filter((message) => isUnreadFor(message, userId)).map(({ id }) => id),
      },
    })
    onDone()
  }

  async function handleMarkRead(): Promise<void> {
    try {
      await markRead.mutateAsync()
    } catch {
      return // The hook has already said why.
    }
    finish({ id: itemId(item), key: item.key, kind: item.kind, clientName: item.clientName })
    onDone()
  }

  return (
    <div className="max-w-3xl space-y-4">
      <div
        ref={listRef}
        role="log"
        aria-label="Mesajlar"
        tabIndex={0}
        className="max-h-[52dvh] overflow-y-auto rounded-card border border-border bg-surface px-4 pb-4"
      >
        <QueryState
          isLoading={messagesQuery.isLoading}
          isError={messagesQuery.isError}
          error={messagesQuery.error}
          onRetry={() => void messagesQuery.refetch()}
          skeleton={<SkeletonText lines={6} className="pt-4" />}
        >
          <MessageList messages={messages} currentUserId={userId} />
        </QueryState>
      </div>
      <AnswerBox
        id={itemId(item)}
        label={`${firstName(item.clientName)} için yanıtın`}
        onSend={send}
        onPostpone={onPostpone}
      >
        <button
          type="button"
          onClick={() => void handleMarkRead()}
          disabled={markRead.isPending}
          className={buttonOutline}
        >
          <CheckCheck aria-hidden="true" className="h-5 w-5" />
          Okundu say
        </button>
      </AnswerBox>
    </div>
  )
}
