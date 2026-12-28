'use client'

// Answers that have not left yet. Once they are sent they cannot be taken back, so "undo" is
// offered here and nowhere else.

import type { JSX } from 'react'

import type { CoachQueueKind } from '@repo/api-client'

import { useQueueSession } from '@/lib/coach/queue-session'

const OUTGOING_TEXT: Record<CoachQueueKind, string> = {
  form: 'form yanıtı gidiyor',
  approval: 'program onayı gidiyor',
  message: 'mesajın gidiyor',
  silent: 'mesajın gidiyor',
}

export function OutgoingBar({ onUndo }: { onUndo: (id: string) => void }): JSX.Element {
  const { answers } = useQueueSession()

  return (
    <ul role="status" className="space-y-1 text-sm">
      {answers
        .filter((answer) => answer.status !== 'failed')
        .map((answer) => (
          <li key={answer.id} className="flex min-h-9 items-center justify-between gap-3">
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <span className="font-bold">{answer.clientName}</span>, {OUTGOING_TEXT[answer.kind]}
            </span>
            {answer.status === 'waiting' ? (
              <button
                type="button"
                onClick={() => onUndo(answer.id)}
                className="min-h-11 shrink-0 rounded-control px-2 font-bold text-accent hover:bg-accent-soft md:min-h-9"
              >
                Geri al
              </button>
            ) : null}
          </li>
        ))}
    </ul>
  )
}
