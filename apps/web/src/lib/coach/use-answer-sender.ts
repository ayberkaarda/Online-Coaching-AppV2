'use client'

// Turns a queued answer into its mutation. Mounted once in the frame around all pages, so an
// answer can leave from any screen, and right after a reload.

import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { toast } from 'sonner'

import {
  useApproveProgram,
  useCoachQueue,
  useMarkConversationRead,
  useReviewFormCheck,
  useSendMessage,
} from '@repo/api-client'
import { AlreadyHandledError } from '@repo/api-client/query/supabase-error'
import { queryKeys } from '@repo/api-client/query/keys'

import { recordActivityEvent } from '@/lib/activity/emit'
import { itemId } from '@/lib/coach/queue'
import {
  dropUnreachableAnswers,
  openQueueSession,
  setAnswerSender,
  useQueueSession,
} from '@/lib/coach/queue-session'
import { releaseSource } from '@/lib/drafts'

/** `coachId` is null until the coach screens are open for that account. */
export function useAnswerSender(coachId: string | null): void {
  const queryClient = useQueryClient()
  const { mutateAsync: sendMessage } = useSendMessage()
  const { mutateAsync: markRead } = useMarkConversationRead()
  const { mutateAsync: reviewForm } = useReviewFormCheck()
  const { mutateAsync: approveProgram } = useApproveProgram()

  useEffect(() => {
    if (!coachId) return
    setAnswerSender(async ({ key, kind, clientId, work }) => {
      switch (work.type) {
        case 'message': {
          await sendMessage({
            id: work.messageId,
            senderId: coachId,
            receiverId: clientId,
            clientId,
            message: work.text,
          })
          recordActivityEvent('message_sent')
          // A silent client has no messages to read.
          if (kind !== 'message') return true
          // The message is out, so a failure here is only reported by the hook.
          const isMarked = await markRead({ clientId, ids: work.seenIds }).then(
            () => true,
            () => false
          )
          // The key names the newest unread message. One the coach has not seen stays open.
          if (isMarked && work.seenIds.some((id) => key === `message:${id}`)) return true
          void queryClient.invalidateQueries({ queryKey: queryKeys.coachQueue() })
          return false
        }
        case 'form':
          await reviewForm({ formCheckId: work.formCheckId, clientId, coachFeedback: work.text })
          return true
        case 'approval':
          try {
            await approveProgram({ approvalId: work.approvalId, clientId, plan: work.plan })
          } catch (error) {
            if (error instanceof AlreadyHandledError) releaseSource(work.approvalId)
            throw error
          }
          releaseSource(work.approvalId)
          return true
      }
    })
    openQueueSession(coachId)
    return () => setAnswerSender(null)
  }, [coachId, queryClient, sendMessage, markRead, reviewForm, approveProgram])

  // Follows the queue only while something failed, also on screens that do not show it.
  const hasFailed = useQueueSession().answers.some((answer) => answer.status === 'failed')
  const queue = useCoachQueue(coachId !== null && hasFailed)
  const items = queue.isSuccess ? queue.data : undefined

  useEffect(() => {
    if (!coachId || !hasFailed || !items) return
    for (const { clientName, work } of dropUnreachableAnswers(new Set(items.map(itemId)))) {
      toast.info(`${clientName}: gönderilemeyen yanıtın kaldırıldı, bu iş artık sırada değil.`, {
        duration: Infinity,
        ...('text' in work
          ? {
              description: work.text,
              action: {
                label: 'Metni kopyala',
                onClick: () => void navigator.clipboard.writeText(work.text).catch(() => undefined),
              },
            }
          : {}),
      })
    }
  }, [coachId, hasFailed, items])
}
