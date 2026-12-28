'use client'

// Turns a queued answer into its mutation. Mounted once in the frame around all pages, so an
// answer can leave from any screen, and right after a reload.

import { useEffect } from 'react'

import {
  useApproveProgram,
  useMarkConversationRead,
  useReviewFormCheck,
  useSendMessage,
} from '@repo/api-client'

import { recordActivityEvent } from '@/lib/activity/emit'
import { openQueueSession, setAnswerSender } from '@/lib/coach/queue-session'

/** `coachId` is null until the coach screens are open for that account. */
export function useAnswerSender(coachId: string | null): void {
  const { mutateAsync: sendMessage } = useSendMessage()
  const { mutateAsync: markRead } = useMarkConversationRead()
  const { mutateAsync: reviewForm } = useReviewFormCheck()
  const { mutateAsync: approveProgram } = useApproveProgram()

  useEffect(() => {
    if (!coachId) return
    setAnswerSender(async ({ clientId, work }) => {
      switch (work.type) {
        case 'message':
          await sendMessage({
            id: work.messageId,
            senderId: coachId,
            receiverId: clientId,
            clientId,
            message: work.text,
          })
          recordActivityEvent('message_sent')
          if (work.seenIds.length > 0) {
            // The message is out, so a failure here is only reported by the hook.
            await markRead({ clientId, ids: work.seenIds }).catch(() => undefined)
          }
          return
        case 'form':
          return reviewForm({ formCheckId: work.formCheckId, clientId, coachFeedback: work.text })
        case 'approval':
          return approveProgram({ approvalId: work.approvalId, clientId, plan: work.plan })
      }
    })
    openQueueSession(coachId)
    return () => setAnswerSender(null)
  }, [coachId, sendMessage, markRead, reviewForm, approveProgram])
}
