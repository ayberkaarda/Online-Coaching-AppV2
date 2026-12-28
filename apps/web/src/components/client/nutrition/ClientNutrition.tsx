'use client'

// Today against the target with the client's own meals, and the week plan. The coach's version
// is `CoachNutritionTab`.

import type { JSX } from 'react'

import {
  useDeleteNutritionLog,
  useFoods,
  useNutritionLogs,
  useSaveNutritionPlan,
} from '@repo/api-client'

import { PageHeading } from '@/components/client/PageHeading'
import { MealForm } from '@/components/client/nutrition/MealForm'
import { MealHistory } from '@/components/client-page/MealHistory'
import { SaveBar } from '@/components/client-page/SaveBar'
import { DietGeneratorForm } from '@/components/nutrition/DietGeneratorForm'
import { MacroSummary } from '@/components/nutrition/MacroSummary'
import { NutritionWeekTable } from '@/components/nutrition/NutritionWeekTable'
import { PlanExports } from '@/components/nutrition/PlanExports'
import { QuickAddFood } from '@/components/nutrition/QuickAddFood'
import { useDietDraft } from '@/components/nutrition/use-diet-draft'
import { ChipFilter, QueryState, SkeletonText } from '@/components/ui'
import { useImageExport } from '@/lib/use-image-export'

const PARTS = [
  { value: 'today', label: 'Öğünler' },
  { value: 'plan', label: 'Haftalık plan' },
] as const

export interface ClientNutritionProps {
  clientId: string
  now: Date
  section: string | null
  onSectionChange: (section: string | null) => void
}

export function ClientNutrition({
  clientId,
  now,
  section,
  onSectionChange,
}: ClientNutritionProps): JSX.Element {
  const open = PARTS.find((part) => part.value === section)?.value ?? 'today'

  return (
    <div className="@container space-y-6">
      <PageHeading title="Beslenme" />
      <ChipFilter
        label="Beslenme bölümü"
        value={open}
        options={PARTS}
        onChange={(next) => onSectionChange(next === 'today' ? null : next)}
      />
      {open === 'today' ? (
        <Meals clientId={clientId} now={now} />
      ) : (
        <WeekPlan clientId={clientId} />
      )}
    </div>
  )
}

function Meals({ clientId, now }: { clientId: string; now: Date }): JSX.Element {
  const { data: foods = [] } = useFoods()
  const logsQuery = useNutritionLogs(clientId)
  const deleteLog = useDeleteNutritionLog()

  return (
    <div className="space-y-10">
      <div className="grid items-start gap-x-12 gap-y-8 @3xl:grid-cols-[20rem_minmax(0,1fr)]">
        <MacroSummary clientId={clientId} title="Bugün yediğin" />
        <MealForm clientId={clientId} foods={foods} />
      </div>
      <section aria-labelledby="meals-title" className="space-y-3">
        <h2 id="meals-title" className="text-20 font-bold text-fg">
          Girdiğin öğünler
        </h2>
        <QueryState
          isLoading={logsQuery.isLoading}
          isError={logsQuery.isError}
          error={logsQuery.error}
          onRetry={() => void logsQuery.refetch()}
          skeleton={<SkeletonText lines={4} />}
        >
          <MealHistory
            logs={logsQuery.data ?? []}
            now={now}
            isDeleting={deleteLog.isPending}
            onDelete={(log) => deleteLog.mutate({ id: log.id, clientId })}
          />
        </QueryState>
      </section>
    </div>
  )
}

function WeekPlan({ clientId }: { clientId: string }): JSX.Element {
  const draft = useDietDraft(clientId, { keep: true })
  const savePlan = useSaveNutritionPlan()
  const { ref, download } = useImageExport<HTMLDivElement>('nutrition')

  return (
    <section aria-labelledby="diet-title" className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="diet-title" className="text-20 font-bold text-fg">
          Haftalık beslenme planı
        </h2>
        <PlanExports plan={draft.plan} onDownloadImage={download} />
      </div>
      <details>
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-base font-bold text-accent">
          Kurallardan taslak oluştur
        </summary>
        <div className="mt-3">
          <DietGeneratorForm foods={draft.foods} onGenerated={draft.replace} />
        </div>
      </details>
      <div ref={ref} className="bg-canvas">
        <NutritionWeekTable plan={draft.plan} onChangeDay={draft.setDay} query={draft.query} />
      </div>
      <QuickAddFood foods={draft.foods} onAdd={draft.addFood} />
      <SaveBar
        label="Beslenme planını kaydet"
        isReady={draft.isReady}
        isDirty={draft.isDirty}
        isSaving={savePlan.isPending}
        onSave={() =>
          void draft.save((plan) => savePlan.mutateAsync({ clientIds: [clientId], plan }))
        }
        onDiscard={draft.discard}
      />
    </section>
  )
}
