'use client'

// Everything about one client's training: the week plan and its draft tools, suggestions,
// blocks, technique videos and the log. The open part lives in the URL.

import { Download } from 'lucide-react'
import type { JSX } from 'react'
import { useEffect, useState } from 'react'

import {
  useApproveProgram,
  usePendingApprovals,
  useProgressionSuggestions,
  useSaveWorkoutPlan,
} from '@repo/api-client'
import type { Profile, ProgramApproval } from '@repo/types'

import { AlsoApplyTo } from '@/components/client-page/AlsoApplyTo'
import { SaveBar } from '@/components/client-page/SaveBar'
import { SessionHistory } from '@/components/client-page/SessionHistory'
import { ExerciseVideos } from '@/components/training/ExerciseVideos'
import { MesocycleEditor } from '@/components/training/MesocycleEditor'
import { ProgressionSuggestions } from '@/components/training/ProgressionSuggestions'
import { ChipFilter, SkeletonTable, buttonOutline, buttonPrimary } from '@/components/ui'
import { ExerciseLibrary } from '@/components/workout/ExerciseLibrary'
import { ProgramGeneratorForm } from '@/components/workout/ProgramGeneratorForm'
import { WeekPlanTable } from '@/components/workout/WeekPlanTable'
import { usePlanDraft, type PlanDraft } from '@/components/workout/use-plan-draft'
import { releaseSource } from '@/lib/drafts'
import { capitalize, formatWhen } from '@/lib/format'
import { useQueueSession } from '@/lib/coach/queue-session'
import { getTodayName } from '@/lib/utils'
import { jsonToWorkoutPlan } from '@/lib/workout-plan'

const SECTIONS = ['program', 'suggestions', 'blocks', 'videos', 'log'] as const
type Section = (typeof SECTIONS)[number]

export interface CoachTrainingTabProps {
  clientId: string
  section: string | null
  onSectionChange: (section: string | null) => void
  /** Active clients a save can also be applied to. */
  others: readonly Profile[]
  onDownloadImage: () => void
}

export function CoachTrainingTab({
  clientId,
  section,
  onSectionChange,
  others,
  onDownloadImage,
}: CoachTrainingTabProps): JSX.Element {
  const [today] = useState(() => getTodayName())
  const [alsoFor, setAlsoFor] = useState<string[]>([])
  const draft = usePlanDraft(clientId, { keep: true })
  const savePlan = useSaveWorkoutPlan()
  const { suggestions } = useProgressionSuggestions(clientId)
  const approvals = usePendingApprovals(clientId)

  const open: Section = SECTIONS.find((item) => item === section) ?? 'program'

  // The opened program was approved or rejected, here or anywhere else. From now on the table
  // shows the client's plan again, with only the days on top that the coach changed.
  const { source } = draft
  const isHandled =
    source !== null &&
    approvals.data !== undefined &&
    !approvals.data.some((approval) => approval.id === source)
  useEffect(() => {
    if (isHandled) releaseSource(source)
  }, [isHandled, source])

  // An outdated plan or program under the edits would be written back with them.
  const isSettled = !draft.query.isFetching && !approvals.isFetching && !isHandled

  async function save(): Promise<void> {
    const clientIds = [clientId, ...alsoFor]
    if (await draft.save((plan) => savePlan.mutateAsync({ clientIds, plan }))) setAlsoFor([])
  }

  // A waiting draft sits above everything else, so nothing is shown until it is known.
  if (approvals.isLoading) return <SkeletonTable rows={7} cols={2} />

  return (
    <div className="space-y-6">
      {approvals.isError ? (
        <p role="alert" className="text-base text-fg">
          Onay bekleyen program var mı, okunamadı.{' '}
          <button
            type="button"
            onClick={() => void approvals.refetch()}
            className="min-h-11 font-bold text-accent"
          >
            Yeniden dene
          </button>
        </p>
      ) : null}
      <ApprovalBanner
        clientId={clientId}
        approval={approvals.data?.[0]}
        draft={draft}
        isTableOpen={open === 'program'}
        onOpenTable={() => onSectionChange(null)}
      />

      <ChipFilter<Section>
        label="Antrenman bölümü"
        value={open}
        onChange={(next) => onSectionChange(next === 'program' ? null : next)}
        options={[
          { value: 'program', label: 'Program' },
          { value: 'suggestions', label: 'Öneriler', count: suggestions.length },
          { value: 'blocks', label: 'Bloklar' },
          { value: 'videos', label: 'Videolar' },
          { value: 'log', label: 'Kayıtlar' },
        ]}
      />

      {open === 'program' ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-20 font-bold text-fg">Haftalık program</h2>
            <button type="button" onClick={onDownloadImage} className={buttonOutline}>
              <Download aria-hidden="true" className="h-5 w-5 shrink-0" />
              Görsel indir
            </button>
          </div>
          <div className="grid items-start gap-x-8 gap-y-8 @2xl:grid-cols-[minmax(0,1fr)_16rem]">
            <div className="min-w-0 space-y-4">
              <WeekPlanTable
                plan={draft.plan}
                onChangeDay={draft.setDay}
                onDropExercise={draft.addExercise}
                placeholder="Her satıra bir hareket: Squat - 4x8"
                compact
                query={draft.query}
              />
              <AlsoApplyTo
                others={others}
                selectedIds={alsoFor}
                onChange={setAlsoFor}
                what="programı"
              />
              <SaveBar
                label="Antrenman tablosunu güncelle"
                isReady={draft.isReady && isSettled}
                isDirty={draft.isDirty}
                isSaving={savePlan.isPending}
                onSave={() => void save()}
                onDiscard={draft.discard}
              />
            </div>
            <ExerciseLibrary initialDay={today} onAdd={draft.addExercise} />
          </div>
          <details>
            <summary className="inline-flex min-h-11 cursor-pointer items-center text-base font-bold text-accent">
              Kurallardan taslak oluştur
            </summary>
            <div className="mt-3">
              <ProgramGeneratorForm clientId={clientId} onGenerated={draft.replace} />
            </div>
          </details>
        </div>
      ) : null}
      {open === 'suggestions' ? <ProgressionSuggestions clientId={clientId} /> : null}
      {open === 'blocks' ? <MesocycleEditor clientId={clientId} /> : null}
      {open === 'videos' ? <ExerciseVideos clientId={clientId} /> : null}
      {open === 'log' ? <SessionHistory clientId={clientId} /> : null}
    </div>
  )
}

/**
 * A program that waits for approval. It can only be approved while it is open in the table
 * below, so what gets published is exactly what the coach sees, changes included.
 */
function ApprovalBanner({
  clientId,
  approval,
  draft,
  isTableOpen,
  onOpenTable,
}: {
  clientId: string
  approval: ProgramApproval | undefined
  draft: PlanDraft
  isTableOpen: boolean
  onOpenTable: () => void
}): JSX.Element | null {
  const approve = useApproveProgram()
  const { answers } = useQueueSession()
  if (!approval) return null
  const approvalId = approval.id
  const isInTable = draft.source === approvalId
  // Approved in the queue a moment ago and still in its undo window.
  const isLeaving = answers.some(
    (answer) => answer.key === `approval:${approvalId}` && answer.status !== 'failed'
  )

  function showDraft(): void {
    if (!isInTable) {
      const isFine =
        !draft.isEdited ||
        window.confirm('Tablodaki kaydedilmemiş değişikliklerin yerine bu taslak gelecek. Olur mu?')
      if (!isFine || !approval) return
      draft.open(jsonToWorkoutPlan(approval.workout_data), approvalId)
    }
    onOpenTable()
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-control bg-surface-sunken p-4">
      <p className="min-w-0 flex-1 basis-64 text-base text-fg">
        <strong className="font-bold">Onay bekleyen program var.</strong>{' '}
        {isLeaving
          ? 'Onayın birazdan gidiyor. Geri almak için Sıra’yı aç.'
          : isInTable && isTableOpen
            ? 'Taslak aşağıdaki tabloda. Onaylarsan tablo, değişikliklerinle birlikte danışana gider.'
            : `${capitalize(formatWhen(approval.created_at))} gönderildi.`}
      </p>
      {isLeaving ? null : isInTable && isTableOpen ? (
        <button
          type="button"
          disabled={approve.isPending || !draft.isReady}
          aria-busy={approve.isPending}
          onClick={() =>
            void draft.save((plan) => approve.mutateAsync({ approvalId, clientId, plan }))
          }
          className={buttonPrimary}
        >
          Onayla ve programa işle
        </button>
      ) : (
        <button type="button" onClick={showDraft} className={buttonPrimary}>
          Taslağı görüntüle
        </button>
      )}
    </div>
  )
}
