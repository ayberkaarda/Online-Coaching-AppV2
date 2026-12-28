'use client'

// The client's own proposal: written by hand or filled in by the rule-based generator, then
// sent to the coach. It becomes the program only when the coach approves it.

import type { JSX } from 'react'
import { toast } from 'sonner'

import {
  rowsToSessionExercises,
  usePendingApprovals,
  useSubmitProgramForApproval,
  useWorkoutPlanExercises,
} from '@repo/api-client'
import { dayNameOf } from '@repo/domain'
import { DAY_NAMES, type ProgramApproval, type WorkoutPlan } from '@repo/types'

import { SaveBar } from '@/components/client-page/SaveBar'
import { QueryState, SkeletonTable, buttonOutline } from '@/components/ui'
import { ProgramGeneratorForm } from '@/components/workout/ProgramGeneratorForm'
import { WeekPlanTable } from '@/components/workout/WeekPlanTable'
import { usePlanDraft } from '@/components/workout/use-plan-draft'
import { formatWhen } from '@/lib/format'
import { jsonToWorkoutPlan, parseDayPlan } from '@/lib/workout-plan'

export interface DraftSectionProps {
  clientId: string
  now: Date
  onStartWorkout: (draft: WorkoutPlan) => void
}

export function DraftSection({ clientId, now, onStartWorkout }: DraftSectionProps): JSX.Element {
  const approvalsQuery = usePendingApprovals(clientId)
  const waiting = approvalsQuery.data?.[0]

  return (
    <section aria-labelledby="draft-title" className="max-w-4xl space-y-5">
      <h2 id="draft-title" className="text-20 font-bold text-fg">
        Program taslağı
      </h2>
      <QueryState
        isLoading={approvalsQuery.isLoading}
        isError={approvalsQuery.isError}
        error={approvalsQuery.error}
        onRetry={() => void approvalsQuery.refetch()}
        skeleton={<SkeletonTable rows={7} cols={2} />}
      >
        {waiting ? (
          <WaitingDraft approval={waiting} now={now} />
        ) : (
          <DraftEditor clientId={clientId} now={now} onStartWorkout={onStartWorkout} />
        )}
      </QueryState>
    </section>
  )
}

function WaitingDraft({ approval, now }: { approval: ProgramApproval; now: Date }): JSX.Element {
  const plan = jsonToWorkoutPlan(approval.workout_data)
  return (
    <div className="space-y-5">
      <p role="status" className="max-w-prose text-base text-fg">
        <strong className="font-bold">Koçunun onayı bekleniyor.</strong> Taslağı{' '}
        {formatWhen(approval.created_at, now)} gönderdin. Koçun onaylayınca programın olur, o zamana
        kadar yeni taslak gönderemezsin.
      </p>
      <dl className="divide-y divide-border border-y border-border">
        {DAY_NAMES.filter((day) => plan[day].trim() !== '').map((day) => (
          <div key={day} className="gap-4 py-3 text-base text-fg sm:flex">
            <dt className="shrink-0 font-bold sm:w-28">{day}</dt>
            <dd className="min-w-0 [overflow-wrap:anywhere] whitespace-pre-line">{plan[day]}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function DraftEditor({ clientId, now, onStartWorkout }: DraftSectionProps): JSX.Element {
  const draft = usePlanDraft(clientId, { keep: true })
  const planQuery = useWorkoutPlanExercises(clientId)
  const submit = useSubmitProgramForApproval()

  const today = dayNameOf(now)
  // Today's saved program always comes first; the draft can only fill an empty day.
  const canStart =
    planQuery.isSuccess &&
    rowsToSessionExercises(planQuery.data, today).length === 0 &&
    parseDayPlan(draft.plan[today]).length > 0

  function handleSubmit(): void {
    if (!DAY_NAMES.some((day) => draft.plan[day].trim() !== '')) {
      toast.error('Taslak boş. En az bir güne hareket yaz.')
      return
    }
    void draft.save((plan) => submit.mutateAsync({ clientId, plan }))
  }

  return (
    <div className="space-y-5">
      <p className="max-w-prose text-base text-fg-muted">
        Programını düzenle ya da kurallardan yeni bir taslak oluştur. Koçun onaylayana kadar mevcut
        programın değişmez.
      </p>
      <details>
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-base font-bold text-accent">
          Kurallardan taslak oluştur
        </summary>
        <div className="mt-3">
          <ProgramGeneratorForm clientId={clientId} onGenerated={draft.replace} />
        </div>
      </details>
      <WeekPlanTable
        plan={draft.plan}
        onChangeDay={draft.setDay}
        placeholder="Her satıra bir hareket: Squat - 4x8"
        compact
        query={draft.query}
      />
      {canStart ? (
        <button type="button" onClick={() => onStartWorkout(draft.plan)} className={buttonOutline}>
          Bugün bu taslakla çalış
        </button>
      ) : null}
      <SaveBar
        label="Koçun onayına gönder"
        isReady={draft.isReady}
        isDirty={draft.isDirty}
        isSaving={submit.isPending}
        onSave={handleSubmit}
        onDiscard={draft.discard}
      />
    </div>
  )
}
