'use client'

// What the coach did with the queue in this tab: drafts, items put off, items finished and
// answers that are about to leave. It lives outside React on purpose, so an answer still goes
// out and can still be undone after the coach has moved on to another client or section.
//
// Answers that were not acknowledged yet are also kept in this tab's storage, under the id of
// the coach (`outbox.ts`): a reload or a sign-out in the undo window must not lose them.
// Everything else starts clean from the database after a reload.

import { useSyncExternalStore } from 'react'

import type { CoachQueueKind } from '@repo/api-client'
import { AlreadyHandledError } from '@repo/api-client/query/supabase-error'

import {
  readOutbox,
  writeOutbox,
  type AnswerWork,
  type OutgoingAnswer,
  type PendingAnswer,
} from '@/lib/coach/outbox'

export type { AnswerWork, OutgoingAnswer, PendingAnswer }

/** A sent review or approval cannot be taken back, so it waits here first. */
export const SEND_DELAY_MS = 8_000

/**
 * Does the work of one answer. Rejects when it did not arrive. False means that it arrived but
 * the item is still open, because it holds something the coach has not seen.
 */
export type AnswerSender = (answer: OutgoingAnswer) => Promise<boolean>

export interface FinishedItem {
  id: string
  key: string
  kind: CoachQueueKind
  clientName: string
}

export interface QueueSession {
  drafts: Readonly<Record<string, string>>
  postponed: readonly string[]
  answers: readonly PendingAnswer[]
  finished: readonly FinishedItem[]
}

const EMPTY: QueueSession = { drafts: {}, postponed: [], answers: [], finished: [] }

let state: QueueSession = EMPTY
const listeners = new Set<() => void>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const running = new Map<string, Promise<void>>()
/** The coach the answers belong to; nothing is stored or sent without one. */
let owner: string | null = null
let sender: AnswerSender | null = null

function setState(next: Partial<QueueSession>): void {
  state = { ...state, ...next }
  if (owner && next.answers) writeOutbox(owner, state.answers)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const getQueueSession = (): QueueSession => state

export function useQueueSession(): QueueSession {
  return useSyncExternalStore(subscribe, getQueueSession, () => EMPTY)
}

function clearTimer(id: string): void {
  clearTimeout(timers.get(id))
  timers.delete(id)
}

function withoutAnswer(id: string): PendingAnswer[] {
  return state.answers.filter((answer) => answer.id !== id)
}

function setStatus(id: string, status: PendingAnswer['status']): void {
  setState({
    answers: state.answers.map((answer) => (answer.id === id ? { ...answer, status } : answer)),
  })
}

export function setDraft(id: string, text: string): void {
  setState({ drafts: { ...state.drafts, [id]: text } })
}

/** Moves an item behind the rest of the queue until the next reload. */
export function postpone(id: string): void {
  setState({ postponed: [...state.postponed.filter((item) => item !== id), id] })
}

export function finish(item: FinishedItem): void {
  const drafts = { ...state.drafts }
  delete drafts[item.id]
  setState({
    drafts,
    answers: withoutAnswer(item.id),
    postponed: state.postponed.filter((id) => id !== item.id),
    finished: [item, ...state.finished.filter((done) => done.key !== item.key)],
  })
}

/** The answer is out, the item stays in the queue. */
function dropAnswer(id: string): void {
  const drafts = { ...state.drafts }
  delete drafts[id]
  setState({ drafts, answers: withoutAnswer(id) })
}

/**
 * Takes out failed answers whose item is no longer in the queue: nothing on screen could retry
 * them. `openIds` comes from a fresh queue and holds item ids, not keys, so a client who writes
 * again keeps the failed answer open. The typed text stays as the draft. Returns what was
 * taken out, for the caller to tell the coach.
 */
export function dropUnreachableAnswers(openIds: ReadonlySet<string>): readonly PendingAnswer[] {
  const gone = state.answers.filter(
    (answer) => answer.status === 'failed' && !openIds.has(answer.id)
  )
  if (gone.length > 0)
    setState({ answers: state.answers.filter((answer) => !gone.includes(answer)) })
  return gone
}

async function deliver(answer: PendingAnswer, deliverer: AnswerSender): Promise<void> {
  const { id, key, kind, clientName } = answer
  const startedBy = owner
  let isDone = true
  let isClosed = true
  try {
    isClosed = await deliverer(answer)
  } catch (error) {
    // Handled elsewhere: there is nothing left to send, and the hook has said so.
    isDone = error instanceof AlreadyHandledError
  }
  if (owner !== startedBy) {
    // Signed out meanwhile. The screen belongs to somebody else now, the stored copy does not.
    if (isDone && startedBy) {
      writeOutbox(
        startedBy,
        readOutbox(startedBy).filter((stored) => stored.id !== id)
      )
    }
    return
  }
  if (isDone && isClosed) finish({ id, key, kind, clientName })
  else if (isDone) dropAnswer(id)
  // The mutation has already told the coach why. The draft stays, the item comes back.
  else setStatus(id, 'failed')
}

function send(id: string): void {
  clearTimer(id)
  const answer = state.answers.find((item) => item.id === id)
  if (!answer || !sender || answer.status === 'sending') return
  setStatus(id, 'sending')
  const delivery = deliver(answer, sender).finally(() => {
    if (running.get(id) === delivery) running.delete(id)
  })
  running.set(id, delivery)
}

export function setAnswerSender(next: AnswerSender | null): void {
  sender = next
}

/**
 * Starts the session of a coach whose screens are open, and sends what an earlier page of this
 * tab could not. A failed answer waits for the coach instead: they may have changed their mind.
 */
export function openQueueSession(userId: string): void {
  if (owner === userId) {
    // The screens were closed for a moment and an undo window ended meanwhile.
    for (const { id, status } of state.answers)
      if (status === 'waiting' && !timers.has(id)) send(id)
    return
  }
  resetQueueSession()
  owner = userId
  const stored = readOutbox(userId)
  if (stored.length === 0) return

  const drafts: Record<string, string> = {}
  for (const { id, work } of stored) if ('text' in work) drafts[id] = work.text
  setState({
    drafts,
    answers: stored.map((answer) => ({
      ...answer,
      status: answer.status === 'failed' ? 'failed' : 'waiting',
    })),
  })
  for (const answer of state.answers) if (answer.status === 'waiting') send(answer.id)
}

export function scheduleAnswer(answer: OutgoingAnswer): void {
  clearTimer(answer.id)
  const failed = state.answers.find((item) => item.id === answer.id)?.work
  // Another try of the same text keeps its id: the first one may have arrived after all.
  const work =
    answer.work.type === 'message' && failed?.type === 'message' && failed.text === answer.work.text
      ? { ...answer.work, messageId: failed.messageId }
      : answer.work
  setState({ answers: [...withoutAnswer(answer.id), { ...answer, work, status: 'waiting' }] })
  timers.set(
    answer.id,
    setTimeout(() => send(answer.id), SEND_DELAY_MS)
  )
}

/** Returns false when the answer has already left. */
export function undoAnswer(id: string): boolean {
  const answer = state.answers.find((item) => item.id === id)
  if (answer?.status !== 'waiting') return false
  clearTimer(id)
  setState({ answers: withoutAnswer(id) })
  return true
}

/**
 * Sends everything that still waits and gives it some time to arrive. Returns the answers
 * that did not, including those that failed before.
 */
export async function settleAnswers(timeoutMs: number): Promise<readonly PendingAnswer[]> {
  for (const answer of state.answers) if (answer.status === 'waiting') send(answer.id)
  let timer: ReturnType<typeof setTimeout> | undefined
  await Promise.race([
    Promise.all(running.values()),
    new Promise((resolve) => {
      timer = setTimeout(resolve, timeoutMs)
    }),
  ])
  clearTimeout(timer)
  return state.answers
}

export const hasWaitingAnswers = (): boolean =>
  state.answers.some((answer) => answer.status !== 'failed')

/** Another account must never see these drafts. What is stored stays for its own coach. */
export function resetQueueSession(): void {
  for (const id of [...timers.keys()]) clearTimer(id)
  running.clear()
  owner = null
  setState(EMPTY)
}
