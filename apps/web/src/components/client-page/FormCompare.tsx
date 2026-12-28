'use client'

// Any two form checks side by side; the first and the latest one to begin with.

import type { JSX } from 'react'
import { useState } from 'react'

import type { FormCheckWithUrls } from '@repo/api-client'

import { field, fieldLabel } from '@/components/ui'
import { formatDayMonth, formatDelta, formatKg } from '@/lib/format'

export function FormCompare({
  forms,
  clientName,
  now,
}: {
  forms: readonly FormCheckWithUrls[]
  clientName: string
  now: Date
}): JSX.Element | null {
  const [beforeId, setBeforeId] = useState<string | null>(null)
  const [afterId, setAfterId] = useState<string | null>(null)
  // The query returns the newest first; by default the whole journey is compared.
  const before = forms.find((form) => form.id === beforeId) ?? forms.at(-1)
  const after = forms.find((form) => form.id === afterId) ?? forms[0]
  if (!before || !after) return null
  const isSingle = forms.length === 1

  return (
    <section aria-labelledby="compare-title" className="max-w-3xl space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="compare-title" className="text-20 font-bold text-fg">
          {isSingle ? 'Form fotoğrafı' : 'Öncesi ve sonrası'}
        </h2>
        <p className="text-base font-bold text-fg">
          {before === after ? null : formatDelta(after.current_weight - before.current_weight)}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <CompareSide
          id="formcheck-before"
          label={isSingle ? 'Form' : 'Öncesi'}
          form={before}
          forms={forms}
          clientName={clientName}
          now={now}
          onChange={setBeforeId}
        />
        {isSingle ? null : (
          <CompareSide
            id="formcheck-after"
            label="Sonrası"
            form={after}
            forms={forms}
            clientName={clientName}
            now={now}
            onChange={setAfterId}
          />
        )}
      </div>
    </section>
  )
}

function CompareSide({
  id,
  label,
  form,
  forms,
  clientName,
  now,
  onChange,
}: {
  id: string
  label: string
  form: FormCheckWithUrls
  forms: readonly FormCheckWithUrls[]
  clientName: string
  now: Date
  onChange: (id: string) => void
}): JSX.Element {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      <select
        id={id}
        value={form.id}
        onChange={(event) => onChange(event.target.value)}
        className={field}
      >
        {forms.map((item) => (
          <option key={item.id} value={item.id}>
            {formatDayMonth(item.created_at, now)}, {formatKg(item.current_weight)}
          </option>
        ))}
      </select>
      <div className="mt-2 flex aspect-[3/4] items-center justify-center overflow-hidden rounded-card bg-surface-sunken">
        {form.frontPoseSignedUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived address
          <img
            src={form.frontPoseSignedUrl}
            alt={`${clientName}, ${label.toLocaleLowerCase('tr-TR')}, ${formatDayMonth(form.created_at, now)}`}
            className="h-full w-full object-contain"
          />
        ) : (
          <p className="px-4 text-center text-sm text-fg-muted">Bu kayıt için fotoğraf yok.</p>
        )}
      </div>
    </div>
  )
}
