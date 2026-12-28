'use client'

// The written answer of a queue item. The draft lives in the queue session, so it survives a
// look at another client and comes back when sending fails.

import { Clipboard } from 'lucide-react'
import type { FormEvent, JSX, KeyboardEvent, ReactNode } from 'react'
import { useId } from 'react'
import { toast } from 'sonner'

import { buttonOutline, buttonPrimary, field, fieldLabel } from '@/components/ui'
import { setDraft, useQueueSession } from '@/lib/coach/queue-session'
import { cn } from '@/lib/utils'

export interface AnswerBoxProps {
  id: string
  label: string
  placeholder?: string
  /** Called with the trimmed text; never with an empty one. */
  onSend: (text: string) => void
  onPostpone: (() => void) | null
  /** False while it is not known yet what the answer refers to. Typing is always possible. */
  canSend?: boolean
  children?: ReactNode
}

export function AnswerBox({
  id,
  label,
  placeholder,
  onSend,
  onPostpone,
  canSend = true,
  children,
}: AnswerBoxProps): JSX.Element {
  const fieldId = useId()
  const { drafts, answers } = useQueueSession()
  const text = drafts[id] ?? ''
  const hasFailed = answers.some((answer) => answer.id === id && answer.status === 'failed')

  function submit(): void {
    const answer = text.trim()
    if (answer && canSend) onSend(answer)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      submit()
    }
  }

  async function copyText(): Promise<void> {
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Metin kopyalandı.')
    } catch {
      toast.error('Metin kopyalanamadı. Seçip elle kopyala.')
    }
  }

  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        submit()
      }}
      className="max-w-3xl"
    >
      <label htmlFor={fieldId} className={fieldLabel}>
        {label}
      </label>
      <textarea
        id={fieldId}
        value={text}
        onChange={(event) => setDraft(id, event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        rows={3}
        aria-describedby={`${fieldId}-hint`}
        className={cn(field, 'field-sizing-content max-h-64 min-h-24 resize-y')}
      />
      {hasFailed ? (
        <div
          role="alert"
          className="mt-2 flex flex-wrap items-center gap-x-3 rounded-control bg-danger/10 px-3 py-2 text-base text-fg"
        >
          <span>
            <strong className="text-danger">Yanıt gönderilemedi.</strong> Metnin burada duruyor.
          </span>
          <button
            type="button"
            onClick={() => void copyText()}
            className="flex min-h-11 items-center gap-1.5 font-bold text-accent"
          >
            <Clipboard aria-hidden="true" className="h-4 w-4" />
            Metni kopyala
          </button>
        </div>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={text.trim() === '' || !canSend}
          aria-busy={!canSend}
          className={buttonPrimary}
        >
          {hasFailed ? 'Yeniden dene' : 'Gönder, sıradakine geç'}
        </button>
        {children}
        {onPostpone ? (
          <button type="button" onClick={onPostpone} className={buttonOutline}>
            Sonraya bırak
          </button>
        ) : null}
        <span id={`${fieldId}-hint`} className="text-sm text-fg-muted pointer-coarse:sr-only">
          Ctrl + Enter gönderir
        </span>
      </div>
    </form>
  )
}
