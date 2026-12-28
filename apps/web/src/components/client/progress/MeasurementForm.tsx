'use client'

// One record a day: a second entry for the same day changes only the filled fields. Only the client can write;
// the coach sees the same numbers in `MeasurementsTab`.

import type { FormEvent, JSX } from 'react'
import { useState } from 'react'
import { toast } from 'sonner'

import {
  PROGRESS_METRICS,
  useUpsertProgressEntry,
  validateProgressEntry,
  type ProgressEntryValues,
  type ProgressMetricKey,
} from '@repo/api-client'
import { todayIsoDate } from '@repo/api-client/date'

import { TextField, buttonPrimary, field, fieldLabel } from '@/components/ui'
import { parseDecimal } from '@/lib/format'

type Draft = Record<ProgressMetricKey, string>

const EMPTY: Draft = {
  weight_kg: '',
  waist_cm: '',
  chest_cm: '',
  arm_cm: '',
  thigh_cm: '',
  hip_cm: '',
}

export function MeasurementForm({ clientId }: { clientId: string }): JSX.Element {
  const upsert = useUpsertProgressEntry()
  const [entryDate, setEntryDate] = useState(() => todayIsoDate())
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [notes, setNotes] = useState('')
  const [invalid, setInvalid] = useState<ProgressMetricKey | null>(null)

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    const values: Partial<ProgressEntryValues> = {}
    for (const metric of PROGRESS_METRICS) {
      const value = parseDecimal(draft[metric.key])
      if (value === undefined) {
        setInvalid(metric.key)
        return
      }
      values[metric.key] = value
    }
    setInvalid(null)

    const payload: ProgressEntryValues = {
      ...(values as ProgressEntryValues),
      notes: notes.trim() || null,
    }
    // Says in words what the database would refuse with a constraint name.
    const problem = validateProgressEntry(payload)
    if (problem) {
      toast.error(problem)
      return
    }
    upsert.mutate(
      { clientId, entryDate, ...payload },
      {
        onSuccess: () => {
          setDraft(EMPTY)
          setNotes('')
        },
      }
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby="measurement-title"
      className="space-y-4"
    >
      <div className="space-y-1">
        <h2 id="measurement-title" className="text-20 font-bold text-fg">
          Ölçüm gir
        </h2>
        <p className="max-w-prose text-base text-fg-muted">
          Yalnızca ölçtüğünü yaz. O güne daha önce girdiğin diğer değerler olduğu gibi kalır.
        </p>
      </div>
      <TextField
        id="progress-entry-date"
        label="Ölçüm tarihi"
        type="date"
        value={entryDate}
        max={todayIsoDate()}
        onChange={(event) => setEntryDate(event.target.value)}
      />
      <div className="grid grid-cols-2 gap-3">
        {PROGRESS_METRICS.map((metric) => (
          <TextField
            key={metric.key}
            id={`progress-entry-${metric.key}`}
            label={`${metric.label} (${metric.unit})`}
            inputMode="decimal"
            value={draft[metric.key]}
            onChange={(event) =>
              setDraft((current) => ({ ...current, [metric.key]: event.target.value }))
            }
            error={invalid === metric.key ? 'Sayı yaz ya da boş bırak.' : undefined}
          />
        ))}
      </div>
      <div>
        <label htmlFor="progress-entry-notes" className={fieldLabel}>
          Not (isteğe bağlı)
        </label>
        <textarea
          id="progress-entry-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Örn. sabah aç karnına ölçtüm"
          className={`${field} field-sizing-content min-h-20 resize-none`}
        />
      </div>
      <button
        type="submit"
        disabled={upsert.isPending}
        aria-busy={upsert.isPending}
        className={`${buttonPrimary} max-sm:w-full`}
      >
        Ölçümü kaydet
      </button>
    </form>
  )
}
