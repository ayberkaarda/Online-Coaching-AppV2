// Answers the coach has sent and the server has not acknowledged, kept in this tab's storage
// under the id of the coach. Text and ids only. Sending one of them again is safe: a message
// brings its own primary key, a form or a program only accepts an answer while it is pending.

import { z } from 'zod'

const planSchema = z.object({
  Pazartesi: z.string(),
  Salı: z.string(),
  Çarşamba: z.string(),
  Perşembe: z.string(),
  Cuma: z.string(),
  Cumartesi: z.string(),
  Pazar: z.string(),
})

const workSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('message'),
    /** Primary key of the message, made once per answer. */
    messageId: z.string(),
    text: z.string(),
    /** The client's messages that were on screen; only these become read. */
    seenIds: z.array(z.string()),
  }),
  z.object({ type: z.literal('form'), formCheckId: z.string(), text: z.string() }),
  z.object({ type: z.literal('approval'), approvalId: z.string(), plan: planSchema }),
])

const answerSchema = z.object({
  /** `itemId` of the queue item; drafts and postponed items use the same id. */
  id: z.string(),
  /** The exact queue row that was answered; a later message is a new row. */
  key: z.string(),
  kind: z.enum(['form', 'approval', 'message', 'silent']),
  clientId: z.string(),
  clientName: z.string(),
  work: workSchema,
  status: z.enum(['waiting', 'sending', 'failed']),
})

export type AnswerWork = z.infer<typeof workSchema>
export type PendingAnswer = z.infer<typeof answerSchema>
export type OutgoingAnswer = Omit<PendingAnswer, 'status'>

const storageKey = (userId: string): string => `coach-outbox:${userId}`

export function readOutbox(userId: string): PendingAnswer[] {
  try {
    const parsed = z
      .array(answerSchema)
      .safeParse(JSON.parse(sessionStorage.getItem(storageKey(userId)) ?? '[]'))
    return parsed.success ? parsed.data : []
  } catch {
    return []
  }
}

export function writeOutbox(userId: string, answers: readonly PendingAnswer[]): void {
  try {
    if (answers.length === 0) sessionStorage.removeItem(storageKey(userId))
    else sessionStorage.setItem(storageKey(userId), JSON.stringify(answers))
  } catch {
    // Storage can be full or switched off. The answer still leaves from memory.
  }
}
