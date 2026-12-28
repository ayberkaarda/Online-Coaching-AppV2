'use client'

import Link from 'next/link'
import type { JSX } from 'react'

import { useApproveProgram, usePendingApprovals, useWorkoutPlan } from '@repo/api-client'
import { DAY_NAMES } from '@repo/types'

import type { QueueItemProps } from '@/components/queue/QueueDetail'
import { QueryState, SkeletonTable, buttonOutline, buttonPrimary } from '@/components/ui'
import { itemId } from '@/lib/coach/queue'
import { scheduleAnswer, useQueueSession } from '@/lib/coach/queue-session'
import { cn } from '@/lib/utils'
import { jsonToWorkoutPlan } from '@/lib/workout-plan'

export function ApprovalDetail({ item, onDone, onPostpone }: QueueItemProps): JSX.Element {
  const approvalsQuery = usePendingApprovals(item.clientId)
  const planQuery = useWorkoutPlan(item.clientId)
  const approve = useApproveProgram()
  const { answers } = useQueueSession()

  const approval = approvalsQuery.data?.find((candidate) => candidate.id === item.refId)
  const draft = approval ? jsonToWorkoutPlan(approval.workout_data) : null
  const hasFailed = answers.some(
    (answer) => answer.id === itemId(item) && answer.status === 'failed'
  )
  const activePlan = planQuery.data
  const hasActivePlan = activePlan ? DAY_NAMES.some((day) => activePlan[day].trim() !== '') : false

  function send(): void {
    if (!approval || !draft) return
    scheduleAnswer({
      id: itemId(item),
      key: item.key,
      kind: item.kind,
      clientId: item.clientId,
      clientName: item.clientName,
      run: () =>
        approve.mutateAsync({ approvalId: approval.id, clientId: item.clientId, plan: draft }),
    })
    onDone()
  }

  return (
    <QueryState
      isLoading={approvalsQuery.isLoading || planQuery.isLoading}
      isError={approvalsQuery.isError}
      error={approvalsQuery.error}
      onRetry={() => void approvalsQuery.refetch()}
      skeleton={<SkeletonTable rows={7} cols={2} />}
    >
      {draft ? (
        <div className="max-w-3xl space-y-5">
          <dl className="divide-y divide-border border-y border-border">
            {DAY_NAMES.map((day) => {
              const text = draft[day].trim()
              const isChanged = hasActivePlan && activePlan?.[day].trim() !== text
              return (
                <div key={day} className="gap-4 py-3 sm:flex">
                  <dt className="shrink-0 text-base font-bold text-fg sm:w-32">
                    {day}
                    {isChanged ? (
                      <span className="ml-2 text-sm font-bold text-accent sm:ml-0 sm:block">
                        Değişti
                      </span>
                    ) : null}
                  </dt>
                  <dd
                    className={cn(
                      'min-w-0 text-base [overflow-wrap:anywhere] whitespace-pre-line',
                      text ? 'text-fg' : 'text-fg-muted'
                    )}
                  >
                    {text || 'Boş'}
                  </dd>
                </div>
              )
            })}
          </dl>
          {hasActivePlan ? (
            <p className="text-sm text-fg-muted">
              Onaylarsan bu program, şu an kullandığı programın yerine geçer.
            </p>
          ) : null}
          {hasFailed ? (
            <p
              role="alert"
              className="rounded-control bg-danger/10 px-3 py-2 text-base font-bold text-danger"
            >
              Program onaylanamadı. Yeniden deneyebilirsin.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={send} className={buttonPrimary}>
              {hasFailed ? 'Yeniden dene' : 'Onayla, sıradakine geç'}
            </button>
            <Link href={`/clients?client=${item.clientId}&tab=workout`} className={buttonOutline}>
              Önce düzenle
            </Link>
            {onPostpone ? (
              <button type="button" onClick={onPostpone} className={buttonOutline}>
                Sonraya bırak
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="text-base text-fg-muted">
          Bu taslak artık beklemiyor. Başka bir sekmede onaylamış olabilirsin.
        </p>
      )}
    </QueryState>
  )
}
