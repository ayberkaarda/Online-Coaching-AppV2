'use client'

// Every form check of the client, with the answers, below a comparison of any two.

import { ImageOff } from 'lucide-react'
import Link from 'next/link'
import type { JSX } from 'react'

import { useFormChecks, type FormCheckWithUrls } from '@repo/api-client'

import { FormCompare } from '@/components/client-page/FormCompare'
import { QueryState, SkeletonCard, buttonPrimary } from '@/components/ui'
import { capitalize, formatKg, formatWhen } from '@/lib/format'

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
          {forms.length > 1 ? (
            <FormCompare forms={forms} clientName={clientName} now={now} />
          ) : null}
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
