'use client'

// Everything about one client's training: the week plan and its draft tools, suggestions,
// blocks, technique videos and the log. The open part lives in the URL.

import { Download } from 'lucide-react'
import type { JSX } from 'react'
import { useState } from 'react'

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
import { usePlanDraft } from '@/components/workout/use-plan-draft'
import { capitalize, formatWhen } from '@/lib/format'
import { useUnsavedWarning } from '@/lib/unsaved'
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
  const draft = usePlanDraft(clientId)
  const savePlan = useSaveWorkoutPlan()
  const { suggestions } = useProgressionSuggestions(clientId)
  const approvals = usePendingApprovals(clientId)
  useUnsavedWarning('workout', draft.isDirty)

  const open: Section = SECTIONS.find((item) => item === section) ?? 'program'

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
        onShowDraft={(plan) => {
          draft.replace(plan)
          onSectionChange(null)
        }}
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
                isDirty={draft.isDirty}
                isSaving={savePlan.isPending}
                onSave={() =>
                  savePlan.mutate(
                    { clientIds: [clientId, ...alsoFor], plan: draft.plan },
                    { onSuccess: () => setAlsoFor([]) }
                  )
                }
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

function ApprovalBanner({
  clientId,
  approval,
  onShowDraft,
}: {
  clientId: string
  approval: ProgramApproval | undefined
  onShowDraft: (plan: ReturnType<typeof jsonToWorkoutPlan>) => void
}): JSX.Element | null {
  const approve = useApproveProgram()
  if (!approval) return null
  const plan = jsonToWorkoutPlan(approval.workout_data)

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-control bg-surface-sunken p-4">
      <p className="min-w-0 flex-1 basis-64 text-base text-fg">
        <strong className="font-bold">Onay bekleyen program var.</strong>{' '}
        {capitalize(formatWhen(approval.created_at))} gönderildi.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onShowDraft(plan)} className={buttonOutline}>
          Taslağı görüntüle
        </button>
        <button
          type="button"
          disabled={approve.isPending}
          aria-busy={approve.isPending}
          onClick={() =>
            approve.mutate(
              { approvalId: approval.id, clientId, plan },
              { onSuccess: () => onShowDraft(plan) }
            )
          }
          className={buttonPrimary}
        >
          Onayla ve programa işle
        </button>
      </div>
    </div>
  )
}
