'use client'

// Training blocks of the active plan: name, length, an optional light week and the goal.

import { Plus } from 'lucide-react'
import type { FormEvent, JSX } from 'react'
import { useId, useState } from 'react'

import {
  describeError,
  useActiveWorkoutPlanId,
  useDeleteMesocycle,
  useMesocycles,
  useSaveMesocycle,
  type MesocycleRow,
} from '@repo/api-client'

import { GOAL_LABELS } from '@/components/training/labels'
import {
  QueryState,
  SkeletonTable,
  buttonDanger,
  buttonOutline,
  buttonPrimary,
  buttonQuiet,
  field,
  fieldLabel,
} from '@/components/ui'
import { cn } from '@/lib/utils'

const MAX_WEEKS = 52

export function MesocycleEditor({ clientId }: { clientId: string }): JSX.Element {
  const blocksQuery = useMesocycles(clientId)
  const planIdQuery = useActiveWorkoutPlanId(clientId)
  /** Id of the block being edited, 'new' for the add form. */
  const [editing, setEditing] = useState<string | null>(null)

  const blocks = blocksQuery.data ?? []
  const totalWeeks = blocks.reduce((sum, block) => sum + block.weeks, 0)
  const planId = planIdQuery.data ?? null
  const nextPosition = (blocks.at(-1)?.position ?? -1) + 1

  return (
    <section aria-labelledby="blocks-title" className="max-w-3xl space-y-3">
      <h2 id="blocks-title" className="text-20 font-bold text-fg">
        Antrenman blokları
      </h2>
      <p className="max-w-prose text-base text-fg-muted">
        Danışan içinde olduğu dönemi buradan görür.
        {totalWeeks > 0 ? ` Toplam ${totalWeeks} hafta.` : ''}
      </p>
      <QueryState
        isLoading={blocksQuery.isLoading || planIdQuery.isLoading}
        isError={blocksQuery.isError || planIdQuery.isError}
        error={blocksQuery.error ?? planIdQuery.error}
        onRetry={() => {
          void blocksQuery.refetch()
          void planIdQuery.refetch()
        }}
        skeleton={<SkeletonTable rows={3} cols={2} />}
      >
        {blocks.length > 0 ? (
          <ol className="divide-y divide-border border-y border-border">
            {blocks.map((block) => (
              <li key={block.id} className="py-4">
                {editing === block.id ? (
                  <BlockForm
                    block={block}
                    planId={block.plan_id}
                    position={block.position}
                    onClose={() => setEditing(null)}
                  />
                ) : (
                  <BlockRow block={block} onEdit={() => setEditing(block.id)} />
                )}
              </li>
            ))}
          </ol>
        ) : null}

        {planId === null ? (
          <p className="border-t border-border py-6 text-base text-fg">
            Bloklar kayıtlı bir programa bağlanır. Önce programı kaydet.
          </p>
        ) : editing === 'new' ? (
          <BlockForm
            block={null}
            planId={planId}
            position={nextPosition}
            onClose={() => setEditing(null)}
          />
        ) : (
          <div className="space-y-3">
            {blocks.length === 0 ? (
              <p className="border-t border-border pt-5 text-base text-fg">Henüz blok yok.</p>
            ) : null}
            <button type="button" onClick={() => setEditing('new')} className={buttonOutline}>
              <Plus aria-hidden="true" className="h-5 w-5 shrink-0" />
              Blok ekle
            </button>
          </div>
        )}
      </QueryState>
    </section>
  )
}

function BlockRow({ block, onEdit }: { block: MesocycleRow; onEdit: () => void }): JSX.Element {
  const remove = useDeleteMesocycle()
  const [isConfirming, setIsConfirming] = useState(false)

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <div className="min-w-0 flex-1 basis-64 space-y-2">
        <p className="text-base font-bold [overflow-wrap:anywhere] text-fg">{block.name}</p>
        <Weeks weeks={block.weeks} deloadWeek={block.deload_week} />
        <p className="text-sm text-fg-muted">
          {block.weeks} hafta{block.deload_week ? `, ${block.deload_week}. hafta hafif` : ''}.{' '}
          {GOAL_LABELS[block.goal]}.
        </p>
      </div>
      {isConfirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-base text-fg">Blok silinsin mi?</p>
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => remove.mutate(block.id, { onError: () => setIsConfirming(false) })}
            className={buttonDanger}
          >
            Evet, sil
          </button>
          <button type="button" onClick={() => setIsConfirming(false)} className={buttonOutline}>
            Vazgeç
          </button>
        </div>
      ) : (
        <div className="flex gap-1">
          <button
            type="button"
            onClick={onEdit}
            aria-label={`${block.name} bloğunu düzenle`}
            className={buttonQuiet}
          >
            Düzenle
          </button>
          <button
            type="button"
            onClick={() => setIsConfirming(true)}
            aria-label={`${block.name} bloğunu sil`}
            className={cn(buttonQuiet, 'text-fg')}
          >
            Sil
          </button>
        </div>
      )}
    </div>
  )
}

/** One mark per week; the light week is an outline. The text beside it says the same. */
function Weeks({ weeks, deloadWeek }: { weeks: number; deloadWeek: number | null }): JSX.Element {
  return (
    <div aria-hidden="true" className="flex max-w-md gap-1">
      {Array.from({ length: Math.min(weeks, MAX_WEEKS) }, (_, index) => (
        <span
          key={index}
          className={cn(
            'h-2 max-w-8 min-w-0 flex-1 rounded-sm border border-accent',
            index + 1 !== deloadWeek && 'bg-accent'
          )}
        />
      ))}
    </div>
  )
}

function BlockForm({
  block,
  planId,
  position,
  onClose,
}: {
  block: MesocycleRow | null
  planId: string
  position: number
  onClose: () => void
}): JSX.Element {
  const id = useId()
  const save = useSaveMesocycle()
  const [name, setName] = useState(block?.name ?? '')
  const [weeks, setWeeks] = useState(String(block?.weeks ?? 4))
  const [deloadWeek, setDeloadWeek] = useState(String(block?.deload_week ?? ''))
  const [goal, setGoal] = useState<MesocycleRow['goal']>(block?.goal ?? 'bulk')
  const [problem, setProblem] = useState<string | null>(null)

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    const weekCount = Number(weeks)
    const deload = deloadWeek.trim() === '' ? null : Number(deloadWeek)
    if (name.trim() === '') return setProblem('Bloğa bir ad ver.')
    if (!Number.isInteger(weekCount) || weekCount < 1 || weekCount > MAX_WEEKS) {
      return setProblem(`Süre 1 ile ${MAX_WEEKS} hafta arasında olmalı.`)
    }
    if (deload !== null && (!Number.isInteger(deload) || deload < 1 || deload > weekCount)) {
      return setProblem('Hafif hafta bloğun içinde olmalı.')
    }
    setProblem(null)
    save.mutate(
      {
        ...(block ? { id: block.id } : {}),
        plan_id: planId,
        position,
        name: name.trim(),
        weeks: weekCount,
        deload_week: deload,
        goal,
      },
      { onSuccess: onClose }
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-4 rounded-control bg-surface-sunken p-4"
    >
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
        <div>
          <label htmlFor={`${id}-name`} className={fieldLabel}>
            Blok adı
          </label>
          <input
            id={`${id}-name`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Örn. Hipertrofi 2"
            maxLength={80}
            autoFocus
            className={field}
          />
        </div>
        <div>
          <label htmlFor={`${id}-weeks`} className={fieldLabel}>
            Süre (hafta)
          </label>
          <input
            id={`${id}-weeks`}
            inputMode="numeric"
            value={weeks}
            onChange={(event) => setWeeks(event.target.value)}
            className={field}
          />
        </div>
        <div>
          <label htmlFor={`${id}-deload`} className={fieldLabel}>
            Hafif hafta
          </label>
          <input
            id={`${id}-deload`}
            inputMode="numeric"
            value={deloadWeek}
            onChange={(event) => setDeloadWeek(event.target.value)}
            placeholder="Yok"
            className={field}
          />
        </div>
      </div>
      <div className="sm:max-w-xs">
        <label htmlFor={`${id}-goal`} className={fieldLabel}>
          Amaç
        </label>
        <select
          id={`${id}-goal`}
          value={goal}
          onChange={(event) => setGoal(event.target.value as MesocycleRow['goal'])}
          className={field}
        >
          {Object.entries(GOAL_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {problem || save.isError ? (
        <p role="alert" className="text-base font-bold text-danger">
          {problem ?? describeError(save.error)}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={save.isPending} className={buttonPrimary}>
          {save.isPending ? 'Kaydediliyor' : 'Bloğu kaydet'}
        </button>
        <button type="button" onClick={onClose} className={buttonOutline}>
          Vazgeç
        </button>
      </div>
    </form>
  )
}
