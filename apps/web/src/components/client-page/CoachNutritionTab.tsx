'use client'

// Targets, the week's meals and what the client logged. Meals are the client's own records:
// the coach reads them here and has no control to change them.

import type { JSX } from 'react'
import { useState } from 'react'

import { useNutritionLogs, useSaveNutritionPlan } from '@repo/api-client'
import type { Profile } from '@repo/types'

import { AlsoApplyTo } from '@/components/client-page/AlsoApplyTo'
import { MealHistory } from '@/components/client-page/MealHistory'
import { SaveBar } from '@/components/client-page/SaveBar'
import { CoachTargetEditor } from '@/components/nutrition/CoachTargetEditor'
import { DietGeneratorForm } from '@/components/nutrition/DietGeneratorForm'
import { MacroSummary } from '@/components/nutrition/MacroSummary'
import { NutritionWeekTable } from '@/components/nutrition/NutritionWeekTable'
import { PlanExports } from '@/components/nutrition/PlanExports'
import { QuickAddFood } from '@/components/nutrition/QuickAddFood'
import { useDietDraft } from '@/components/nutrition/use-diet-draft'
import { QueryState, SkeletonText } from '@/components/ui'

export interface CoachNutritionTabProps {
  clientId: string
  /** Active clients the week plan can also be saved to. Targets always stay with this client. */
  others: readonly Profile[]
  now: Date
  onDownloadImage: () => void
}

export function CoachNutritionTab({
  clientId,
  others,
  now,
  onDownloadImage,
}: CoachNutritionTabProps): JSX.Element {
  const [alsoFor, setAlsoFor] = useState<string[]>([])
  const draft = useDietDraft(clientId, { keep: true })
  const logsQuery = useNutritionLogs(clientId)
  const savePlan = useSaveNutritionPlan()

  async function save(): Promise<void> {
    const clientIds = [clientId, ...alsoFor]
    if (await draft.save((plan) => savePlan.mutateAsync({ clientIds, plan }))) setAlsoFor([])
  }

  return (
    <div className="space-y-10">
      <div className="grid items-start gap-x-10 gap-y-8 @3xl:grid-cols-[minmax(0,1fr)_20rem]">
        <CoachTargetEditor clientId={clientId} />
        <MacroSummary clientId={clientId} plain />
      </div>

      <section aria-labelledby="diet-title" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="diet-title" className="text-20 font-bold text-fg">
            Haftalık beslenme planı
          </h2>
          <PlanExports plan={draft.plan} onDownloadImage={onDownloadImage} />
        </div>
        <NutritionWeekTable
          plan={draft.plan}
          onChangeDay={draft.setDay}
          multiline
          query={draft.query}
        />
        <QuickAddFood foods={draft.foods} onAdd={draft.addFood} />
        <AlsoApplyTo
          others={others}
          selectedIds={alsoFor}
          onChange={setAlsoFor}
          what="beslenme planı"
        />
        <SaveBar
          label="Beslenme tablosunu kaydet"
          isReady={draft.isReady}
          isDirty={draft.isDirty}
          isSaving={savePlan.isPending}
          onSave={() => void save()}
          onDiscard={draft.discard}
        />
        <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-base font-bold text-accent">
            Kurallardan taslak oluştur
          </summary>
          <div className="mt-3">
            <DietGeneratorForm foods={draft.foods} onGenerated={draft.replace} />
          </div>
        </details>
      </section>

      <section aria-labelledby="meals-title" className="space-y-3">
        <h2 id="meals-title" className="text-20 font-bold text-fg">
          Danışanın öğün geçmişi (salt okunur)
        </h2>
        <QueryState
          isLoading={logsQuery.isLoading}
          isError={logsQuery.isError}
          error={logsQuery.error}
          onRetry={() => void logsQuery.refetch()}
          skeleton={<SkeletonText lines={4} />}
        >
          <MealHistory logs={logsQuery.data ?? []} now={now} />
        </QueryState>
      </section>
    </div>
  )
}
