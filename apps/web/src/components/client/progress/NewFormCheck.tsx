'use client'

// New form check: front photo and weight are required, back photo and a note are optional.
// Everything stays on the screen when sending fails, and the retry sends the same form, so a
// lost answer never leaves two of them.

import type { FormEvent, JSX } from 'react'
import { useEffect, useState } from 'react'

import {
  abandonFormSubmission,
  createFormSubmission,
  summarizeMetric,
  useProgressTrend,
  useSubmitFormCheck,
  type FormSubmission,
} from '@repo/api-client'
import { useSupabaseClient } from '@repo/api-client/context'
import { formCheckSchema } from '@repo/types/schemas'

import { PosePicker } from '@/components/client/progress/PosePicker'
import { TextField, buttonPrimary, field, fieldLabel } from '@/components/ui'
import { recordActivityEvent } from '@/lib/activity/emit'
import { formatDayMonth, formatKg, parseDecimal } from '@/lib/format'

const NOTE_LIMIT = 500

/** The screen is back (React mounts twice in development), so the form counts again. */
function reopen(submission: FormSubmission): void {
  submission.abandoned = false
}

export interface NewFormCheckProps {
  clientId: string
  onSent: () => void
}

export function NewFormCheck({ clientId, onSent }: NewFormCheckProps): JSX.Element {
  const supabase = useSupabaseClient()
  const submit = useSubmitFormCheck()
  const trend = useProgressTrend(clientId, 90)
  // One per form on the screen, so every retry sends the same form.
  const [submission] = useState(createFormSubmission)
  const [front, setFront] = useState<File | null>(null)
  const [back, setBack] = useState<File | null>(null)
  const [weight, setWeight] = useState('')
  const [notes, setNotes] = useState('')
  const [weightError, setWeightError] = useState<string>()
  const [isFrontMissing, setIsFrontMissing] = useState(false)

  const lastWeight = trend.data ? summarizeMetric(trend.data, 'weight_kg').last : null

  // Leaving without sending: photos of a failed attempt do not stay on the server.
  useEffect(() => {
    reopen(submission)
    return () => void abandonFormSubmission(supabase, submission).catch(() => undefined)
  }, [submission, supabase])

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    const parsed = formCheckSchema.safeParse({
      weight: parseDecimal(weight) ?? Number.NaN,
      notes: notes.trim() || undefined,
    })
    const weightIssue = parsed.error?.issues.find((issue) => issue.path[0] === 'weight')
    setWeightError(weight.trim() === '' ? 'Bugünkü kilonu yaz.' : weightIssue?.message)
    setIsFrontMissing(front === null)
    if (!parsed.success || !front) return

    submit.mutate(
      {
        submission,
        clientId,
        currentWeight: parsed.data.weight,
        frontFile: front,
        backFile: back ?? undefined,
        notes: parsed.data.notes,
      },
      {
        onSuccess: () => {
          recordActivityEvent('form_check_uploaded')
          onSent()
        },
      }
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-labelledby="new-form-title" className="space-y-4">
      <div className="space-y-1">
        <h2 id="new-form-title" className="text-20 font-bold text-fg">
          Yeni form
        </h2>
        <p className="max-w-prose text-base text-fg-muted">
          Her hafta aynı yerde, aynı ışıkta ve tüm vücudun kadrajdayken çek. Fotoğrafları yalnızca
          sen ve koçun görür.
        </p>
      </div>
      <div className="grid max-w-md grid-cols-2 gap-3">
        <PosePicker
          id="form-front"
          label="Önden"
          hint="Gerekli"
          file={front}
          onChange={(file) => {
            setFront(file)
            if (file) setIsFrontMissing(false)
          }}
          isDisabled={submit.isPending}
          error={isFrontMissing ? 'Önden bir fotoğraf ekle.' : undefined}
        />
        <PosePicker
          id="form-back"
          label="Arkadan"
          hint="İsteğe bağlı"
          file={back}
          onChange={setBack}
          isDisabled={submit.isPending}
        />
      </div>
      <TextField
        id="form-weight"
        label="Bugünkü kilon (kg)"
        inputMode="decimal"
        autoComplete="off"
        value={weight}
        onChange={(event) => setWeight(event.target.value)}
        hint={
          lastWeight
            ? `Son ölçüm ${formatKg(lastWeight.value)}, ${formatDayMonth(lastWeight.date)}`
            : undefined
        }
        error={weightError}
      />
      <div>
        <label htmlFor="form-notes" className={fieldLabel}>
          Koçuna not (isteğe bağlı)
        </label>
        <textarea
          id="form-notes"
          value={notes}
          maxLength={NOTE_LIMIT}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Örn. bu hafta iki antrenman kaçırdım"
          className={`${field} field-sizing-content min-h-20 resize-none`}
        />
      </div>
      <button
        type="submit"
        disabled={submit.isPending}
        aria-busy={submit.isPending}
        className={`${buttonPrimary} w-full`}
      >
        {submit.isPending ? 'Gönderiliyor' : submit.isError ? 'Yeniden gönder' : 'Formu gönder'}
      </button>
      {submit.isError ? (
        <p role="status" className="text-base text-fg">
          Form henüz gitmedi. Yazdıkların duruyor.
        </p>
      ) : null}
    </form>
  )
}
