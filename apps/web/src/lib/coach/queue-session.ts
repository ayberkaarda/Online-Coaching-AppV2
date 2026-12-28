'use client'

// What the coach did with the queue in this tab: drafts, items put off, items finished and
// answers that are about to leave. It lives outside React on purpose, so an answer still goes
// out and can still be undone after the coach has moved on to another client or section.
// Nothing here is written to storage: a reload starts clean from the database.

import { useSyncExternalStore } from 'react'

import type { CoachQueueKind } from '@repo/api-client'

/** A sent review or approval cannot be taken back, so it waits here first. */
export const SEND_DELAY_MS = 8_000

export interface OutgoingAnswer {
  /** `itemId` of the queue item; drafts and postponed items use the same id. */
  id: string
  /** The exact queue row that was answered; a later message is a new row. */
  key: string
  kind: CoachQueueKind
  clientId: string
  clientName: string
  run: () => Promise<unknown>
}

export interface PendingAnswer extends OutgoingAnswer {
  status: 'waiting' | 'sending' | 'failed'
}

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

function setState(next: Partial<QueueSession>): void {
  state = { ...state, ...next }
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

async function send(id: string): Promise<void> {
  clearTimer(id)
  const answer = state.answers.find((item) => item.id === id)
  if (!answer || answer.status === 'sending') return
  setStatus(id, 'sending')
  try {
    await answer.run()
    finish({ id, key: answer.key, kind: answer.kind, clientName: answer.clientName })
  } catch {
    // The mutation has already told the coach why. The draft stays, the item comes back.
    setStatus(id, 'failed')
  }
}

export function scheduleAnswer(answer: OutgoingAnswer): void {
  clearTimer(answer.id)
  setState({ answers: [...withoutAnswer(answer.id), { ...answer, status: 'waiting' }] })
  timers.set(
    answer.id,
    setTimeout(() => void send(answer.id), SEND_DELAY_MS)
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

/** Sends everything that still waits; used before sign-out and when the page closes. */
export async function flushAnswers(): Promise<void> {
  await Promise.all(
    state.answers.filter((item) => item.status === 'waiting').map((item) => send(item.id))
  )
}

export const hasWaitingAnswers = (): boolean =>
  state.answers.some((answer) => answer.status !== 'failed')

/** Another account must never see these drafts. */
export function resetQueueSession(): void {
  for (const id of [...timers.keys()]) clearTimer(id)
  setState(EMPTY)
}
