'use client'

import type { JSX } from 'react'

import {
  useFormChecks,
  useProgressPhotos,
  useReviewFormCheck,
  type FormCheckWithUrls,
} from '@repo/api-client'

import { AnswerBox } from '@/components/queue/AnswerBox'
import { PoseCompare } from '@/components/queue/PoseCompare'
import type { QueueItemProps } from '@/components/queue/QueueDetail'
import { QueryState, Skeleton } from '@/components/ui'
import { buildPosePairs } from '@/lib/coach/pose-pairs'
import { itemId } from '@/lib/coach/queue'
import { scheduleAnswer } from '@/lib/coach/queue-session'
import { firstName, formatDayMonth, formatDelta, formatKg } from '@/lib/format'

export function FormDetail({ item, now, onDone, onPostpone }: QueueItemProps): JSX.Element {
  const formsQuery = useFormChecks(item.clientId)
  const photosQuery = useProgressPhotos(item.clientId)
  const review = useReviewFormCheck()

  const forms = formsQuery.data ?? []
  const form = forms.find((candidate) => candidate.id === item.refId)
  const pairs = form ? buildPosePairs(form, forms, photosQuery.data ?? []) : []

  function send(text: string): void {
    if (!item.refId) return
    const formCheckId = item.refId
    scheduleAnswer({
      id: itemId(item),
      key: item.key,
      kind: item.kind,
      clientId: item.clientId,
      clientName: item.clientName,
      run: () => review.mutateAsync({ formCheckId, clientId: item.clientId, coachFeedback: text }),
    })
    onDone()
  }

  return (
    <div className="space-y-5">
      <QueryState
        // The side view comes from another table; waiting for it keeps the tabs from jumping.
        isLoading={formsQuery.isLoading || photosQuery.isLoading}
        isError={formsQuery.isError}
        error={formsQuery.error}
        onRetry={() => void formsQuery.refetch()}
        skeleton={
          <div className="max-w-3xl space-y-3" role="status">
            <span className="sr-only">Yükleniyor</span>
            <Skeleton className="h-9 w-40" />
            <div className="grid grid-cols-2 gap-2">
              <Skeleton className="aspect-[3/4] max-h-[min(44dvh,34rem)] w-full" />
              <Skeleton className="aspect-[3/4] max-h-[min(44dvh,34rem)] w-full" />
            </div>
          </div>
        }
      >
        {form ? (
          <>
            <PoseCompare pairs={pairs} clientName={item.clientName} now={now} />
            {pairs.some((pair) => pair.previous?.weightKg) ? null : (
              <WeightLine form={form} forms={forms} now={now} hasPhotos={pairs.length > 0} />
            )}
            {form.notes?.trim() ? (
              <p className="max-w-prose text-base [overflow-wrap:anywhere] whitespace-pre-wrap text-fg">
                “{form.notes.trim()}”
              </p>
            ) : null}
          </>
        ) : (
          <p className="text-base text-fg-muted">
            Bu form artık bulunamıyor. Başka bir sekmede yanıtlamış olabilirsin.
          </p>
        )}
      </QueryState>
      <AnswerBox
        id={itemId(item)}
        label={`${firstName(item.clientName)} için yanıtın`}
        placeholder="Ne iyi gitti, neyi değiştirsin?"
        onSend={send}
        onPostpone={onPostpone}
      />
    </div>
  )
}

/** Weight and its change in words, for a form whose photos cannot show both under them. */
function WeightLine({
  form,
  forms,
  now,
  hasPhotos,
}: {
  form: FormCheckWithUrls
  forms: readonly FormCheckWithUrls[]
  now: Date
  hasPhotos: boolean
}): JSX.Element | null {
  if (!form.current_weight) return null
  const previous = forms
    .filter((item) => item.created_at < form.created_at && item.current_weight)
    .reduce<FormCheckWithUrls | null>(
      (latest, item) => (!latest || item.created_at > latest.created_at ? item : latest),
      null
    )
  // The photo already carries this weight; without an older one there is nothing to add.
  if (!previous && hasPhotos) return null
  return (
    <p className="text-base text-fg">
      <strong className="font-extrabold">{formatKg(form.current_weight)}</strong>
      {previous?.current_weight
        ? `, ${formatDayMonth(previous.created_at, now)} formuna göre ${formatDelta(
            form.current_weight - previous.current_weight
          )}`
        : ', ilk form'}
    </p>
  )
}
