'use client'

// Every form check of the client: two of them side by side, then the list with the answers.

import { ImageOff } from 'lucide-react'
import Link from 'next/link'
import type { JSX } from 'react'
import { useState } from 'react'

import { useFormChecks, type FormCheckWithUrls } from '@repo/api-client'

import { QueryState, SkeletonCard, buttonPrimary, field, fieldLabel } from '@/components/ui'
import { capitalize, formatDayMonth, formatDelta, formatKg, formatWhen } from '@/lib/format'

export interface FormHistoryTabProps {
  clientId: string
  clientName: string
  now: Date
}

export function FormHistoryTab({ clientId, clientName, now }: FormHistoryTabProps): JSX.Element {
  const formsQuery = useFormChecks(clientId)
  const forms = formsQuery.data ?? []

  return (
    <QueryState
      isLoading={formsQuery.isLoading}
      isError={formsQuery.isError}
      error={formsQuery.error}
      onRetry={() => void formsQuery.refetch()}
      skeleton={<SkeletonCard />}
    >
      {forms.length === 0 ? (
        <p className="py-6 text-base text-fg">Henüz form check göndermedi.</p>
      ) : (
        <div className="space-y-10">
          {forms.length > 1 ? <Compare forms={forms} clientName={clientName} now={now} /> : null}
          <section aria-labelledby="forms-title" className="space-y-3">
            <h2 id="forms-title" className="text-20 font-bold text-fg">
              Gönderdiği formlar
            </h2>
            <ul className="divide-y divide-border border-y border-border">
              {forms.map((form) => (
                <FormRow key={form.id} form={form} now={now} />
              ))}
            </ul>
          </section>
        </div>
      )}
    </QueryState>
  )
}

function Compare({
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

  return (
    <section aria-labelledby="compare-title" className="max-w-3xl space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="compare-title" className="text-20 font-bold text-fg">
          Öncesi ve sonrası
        </h2>
        <p className="text-base font-bold text-fg">
          {formatDelta(after.current_weight - before.current_weight)}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <CompareSide
          id="formcheck-before"
          label="Öncesi"
          form={before}
          forms={forms}
          clientName={clientName}
          now={now}
          onChange={setBeforeId}
        />
        <CompareSide
          id="formcheck-after"
          label="Sonrası"
          form={after}
          forms={forms}
          clientName={clientName}
          now={now}
          onChange={setAfterId}
        />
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

function FormRow({ form, now }: { form: FormCheckWithUrls; now: Date }): JSX.Element {
  const isWaiting = form.status === 'pending'
  return (
    <li
      role="group"
      aria-label={`Form check kaydı, ${form.current_weight} kg`}
      className="flex items-start gap-4 py-4"
    >
      <div className="flex h-24 w-18 shrink-0 items-center justify-center overflow-hidden rounded-control bg-surface-sunken">
        {form.frontPoseSignedUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived address
          <img
            src={form.frontPoseSignedUrl}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <ImageOff aria-hidden="true" className="h-5 w-5 text-fg-muted" />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex flex-wrap items-baseline gap-x-3 text-base">
          <span className="font-bold text-fg">{formatKg(form.current_weight)}</span>
          <span className="text-fg-muted">{capitalize(formatWhen(form.created_at, now))}</span>
        </p>
        {isWaiting ? (
          <p className="text-base text-fg">Yanıtını bekliyor.</p>
        ) : form.coach_feedback ? (
          <p className="max-w-prose text-base [overflow-wrap:anywhere] whitespace-pre-line text-fg">
            <span className="text-fg-muted">Yanıtın: </span>
            {form.coach_feedback}
          </p>
        ) : null}
      </div>
      {isWaiting ? (
        <Link href={`/?item=form:${form.id}`} className={`${buttonPrimary} shrink-0`}>
          Yanıtla
        </Link>
      ) : null}
    </li>
  )
}
