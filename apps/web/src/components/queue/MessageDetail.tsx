'use client'

// Reading a message here does not mark it as read: it stays work until it is answered or the
// coach says it is done.

import { CheckCheck } from 'lucide-react'
import type { JSX } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { useMarkConversationRead, useMessages, useSession } from '@repo/api-client'
import { queryKeys } from '@repo/api-client/query/keys'
import type { Message } from '@repo/types'
import { useQueryClient } from '@tanstack/react-query'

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
  const queryClient = useQueryClient()
  const listRef = useRef<HTMLDivElement | null>(null)

  const messages = visiblePart(messagesQuery.data ?? [], userId)
  const lastId = messages.at(-1)?.id

  // The cached conversation can be older than the queue. Nothing can be answered before it was
  // read again, and once more when a newer message moves this item.
  const { refetch } = messagesQuery
  const [readFor, setReadFor] = useState<string | null>(null)
  const isCurrent = readFor === item.key
  const readAgain = useCallback((): void => {
    if (!userId) return
    void refetch().then(({ isSuccess }) => {
      if (isSuccess) setReadFor(item.key)
    })
  }, [userId, refetch, item.key])

  useEffect(readAgain, [readAgain])

  const unreadIds = messages.filter((message) => isUnreadFor(message, userId)).map(({ id }) => id)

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
        seenIds: unreadIds,
      },
    })
    onDone()
  }

  async function handleMarkRead(): Promise<void> {
    try {
      await markRead.mutateAsync(unreadIds)
    } catch {
      return // The hook has already said why.
    }
    // The newest unread message was not on screen, so it is still unread.
    if (item.refId && !messages.some(({ id }) => id === item.refId)) {
      toast.info('Bu arada yeni bir mesaj geldi. Konuşma yenileniyor.')
      void queryClient.invalidateQueries({ queryKey: queryKeys.coachQueue() })
      readAgain()
      return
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
          onRetry={readAgain}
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
        canSend={isCurrent}
      >
        <button
          type="button"
          onClick={() => void handleMarkRead()}
          disabled={markRead.isPending || !isCurrent}
          className={buttonOutline}
        >
          <CheckCheck aria-hidden="true" className="h-5 w-5" />
          Okundu say
        </button>
      </AnswerBox>
    </div>
  )
}
