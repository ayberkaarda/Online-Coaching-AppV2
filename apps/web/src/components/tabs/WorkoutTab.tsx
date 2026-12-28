'use client'

// The client's workout tab: today's guided workout, the week plan, the rule-based generator
// and sending a program to the coach. The coach edits plans in `CoachTrainingTab`.

import { Clock, Download, Dumbbell, Send } from 'lucide-react'
import type { JSX } from 'react'
import { useState } from 'react'
import { toast } from 'sonner'

import { usePendingApprovals, useSubmitProgramForApproval } from '@repo/api-client'
import { DAY_NAMES, type DayName } from '@repo/types'

import { ProgramGeneratorForm } from '@/components/workout/ProgramGeneratorForm'
import { WeekPlanTable } from '@/components/workout/WeekPlanTable'
import { WorkoutSessionLog } from '@/components/workout/WorkoutSessionLog'
import { useLiveWorkout } from '@/components/workout/use-live-workout'
import { usePlanDraft } from '@/components/workout/use-plan-draft'
import { getTodayName } from '@/lib/utils'

export interface WorkoutTabProps {
  targetId: string | undefined
  currentUserId: string | undefined
  onDownloadImage: () => void
}

export default function WorkoutTab({
  targetId,
  currentUserId,
  onDownloadImage,
}: WorkoutTabProps): JSX.Element {
  const approvalsQuery = usePendingApprovals(targetId)
  const submitForApproval = useSubmitProgramForApproval()
  const isWaitingMyApproval = (approvalsQuery.data ?? []).length > 0

  // Read once: calling the clock during render would break React's purity rule.
  const [today] = useState<DayName>(() => getTodayName())
  const draft = usePlanDraft(targetId)
  const live = useLiveWorkout({ clientId: targetId, currentUserId, today, plan: draft.plan })

  const sendToCoachForApproval = (): void => {
    if (!currentUserId) {
      toast.error('Oturum bulunamadı. Lütfen tekrar giriş yapın.')
      return
    }
    if (!DAY_NAMES.some((day) => draft.plan[day].trim() !== '')) {
      toast.error('Program boş olamaz!')
      return
    }
    submitForApproval.mutate({ clientId: currentUserId, plan: draft.plan })
  }

  if (live.screen) return live.screen

  return (
    <div className="animate-fadeIn space-y-8">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h4 className="font-display text-lg font-bold text-fg">Haftalık Antrenman Planı</h4>
        <div className="flex gap-2">
          {!isWaitingMyApproval && (
            <button
              type="button"
              onClick={live.start}
              className="flex items-center gap-1.5 rounded-control bg-brand px-4 py-2 text-xs font-bold text-brand-fg"
            >
              <Dumbbell aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /> BUGÜNÜ BAŞLAT
            </button>
          )}
          <button
            type="button"
            onClick={onDownloadImage}
            className="flex items-center gap-1.5 rounded-control bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent"
          >
            <Download aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /> Görsel
          </button>
        </div>
      </div>

      {!isWaitingMyApproval && (
        <ProgramGeneratorForm clientId={targetId} onGenerated={draft.replace} />
      )}

      <div className="h-fit w-full overflow-x-auto rounded-card border border-border">
        <WeekPlanTable
          plan={draft.plan}
          onChangeDay={draft.setDay}
          disabled={isWaitingMyApproval}
          query={draft.query}
        />
      </div>

      <WorkoutSessionLog clientId={targetId} />

      <button
        type="button"
        onClick={sendToCoachForApproval}
        disabled={isWaitingMyApproval || submitForApproval.isPending || !draft.isReady}
        aria-busy={submitForApproval.isPending}
        className={`flex w-full items-center justify-center gap-2 rounded-control py-4 font-bold transition-all ${
          isWaitingMyApproval
            ? 'cursor-not-allowed bg-border text-fg-muted'
            : 'bg-warning text-surface hover:opacity-90'
        }`}
      >
        {isWaitingMyApproval ? (
          <>
            <Clock aria-hidden="true" className="h-4 w-4 shrink-0" />
            Koçun Onayı Bekleniyor...
          </>
        ) : (
          <>
            <Send aria-hidden="true" className="h-4 w-4 shrink-0" />
            Bu Programı Koça Onaya Gönder
          </>
        )}
      </button>
    </div>
  )
}
