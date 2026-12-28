'use client'

// The client's nutrition tab: today against the target, their own meals, the calculator and the
// week plan. The coach's version is `CoachNutritionTab`.

import type { JSX } from 'react'
import { toast } from 'sonner'

import { useNutritionLogs, useSaveNutritionPlan } from '@repo/api-client'

import { ClientMealSection } from '@/components/nutrition/ClientMealSection'
import { DietGeneratorForm } from '@/components/nutrition/DietGeneratorForm'
import { MacroSummary } from '@/components/nutrition/MacroSummary'
import { NutritionWeekTable } from '@/components/nutrition/NutritionWeekTable'
import { PlanExports } from '@/components/nutrition/PlanExports'
import { QuickAddFood } from '@/components/nutrition/QuickAddFood'
import { useDietDraft } from '@/components/nutrition/use-diet-draft'

export interface NutritionTabProps {
  targetId: string | undefined
  currentUserId: string | undefined
  onDownloadImage: () => void
}

export default function NutritionTab({
  targetId,
  currentUserId,
  onDownloadImage,
}: NutritionTabProps): JSX.Element {
  const draft = useDietDraft(targetId)
  const logsQuery = useNutritionLogs(targetId)
  const savePlan = useSaveNutritionPlan()

  const handleSave = (): void => {
    if (!currentUserId) {
      toast.error('Oturum bulunamadı. Lütfen tekrar giriş yapın.')
      return
    }
    savePlan.mutate({ clientIds: [currentUserId], plan: draft.plan })
  }

  return (
    <div className="animate-fadeIn space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h4 className="text-lg font-bold text-fg">Haftalık Beslenme Planı</h4>
        <PlanExports plan={draft.plan} onDownloadImage={onDownloadImage} />
      </div>

      {targetId && (
        <div className="space-y-4">
          <MacroSummary clientId={targetId} />
          {currentUserId && (
            <ClientMealSection
              clientId={currentUserId}
              logs={logsQuery.data ?? []}
              foodDB={draft.foods}
            />
          )}
        </div>
      )}

      <DietGeneratorForm foods={draft.foods} onGenerated={draft.replace} />
      <QuickAddFood foods={draft.foods} onAdd={draft.addFood} />
      <NutritionWeekTable plan={draft.plan} onChangeDay={draft.setDay} query={draft.query} />

      <button
        type="button"
        onClick={handleSave}
        disabled={savePlan.isPending || !draft.isReady}
        aria-busy={savePlan.isPending}
        className="w-full rounded-control bg-success py-4 text-sm font-bold text-accent-fg transition-transform hover:bg-success/90 active:scale-[0.97] disabled:opacity-50"
      >
        Beslenme Tablosunu Kaydet
      </button>
    </div>
  )
}
