'use client'

import type { JSX } from 'react'
import { useMemo } from 'react'
import { toast } from 'sonner'

import {
  useNutritionTargets,
  useSetNutritionTargets,
  type NutritionTargets,
} from '@repo/api-client'

import {
  QueryState,
  SkeletonText,
  buttonOutline,
  buttonPrimary,
  field,
  fieldLabel,
} from '@/components/ui'
import { useServerDraft } from '@/lib/drafts'

/** Sayı girişi state'i metin olarak tutulur: boş string = `null` (hedef verilmedi), "0" = 0 (gerçek hedef). */
type TargetDraft = Record<keyof NutritionTargets, string>

function targetsToDraft(targets: NutritionTargets): TargetDraft {
  return {
    kcal: targets.kcal === null ? '' : String(targets.kcal),
    protein_g: targets.protein_g === null ? '' : String(targets.protein_g),
    carb_g: targets.carb_g === null ? '' : String(targets.carb_g),
    fat_g: targets.fat_g === null ? '' : String(targets.fat_g),
  }
}

/** Boş string -> `null`; aksi hâlde tam sayı. Geçersiz/negatif girişte `undefined` döner. */
function parseTargetField(raw: string): number | null | undefined {
  const trimmed = raw.trim()
  if (trimmed === '') return null
  const parsed = Number.parseInt(trimmed, 10)
  if (!Number.isFinite(parsed) || parsed < 0) return undefined
  return parsed
}

const TARGET_FIELD_META: ReadonlyArray<{
  key: keyof NutritionTargets
  label: string
  placeholder: string
}> = [
  { key: 'kcal', label: 'Kalori (kcal)', placeholder: 'Yok' },
  { key: 'protein_g', label: 'Protein (g)', placeholder: 'Yok' },
  { key: 'carb_g', label: 'Karbonhidrat (g)', placeholder: 'Yok' },
  { key: 'fat_g', label: 'Yağ (g)', placeholder: 'Yok' },
]

const isSameText = (a: string, b: string): boolean => a.trim() === b.trim()

/** Daily macro targets of one client. Only the coach can write them. */
export function CoachTargetEditor({ clientId }: { clientId: string }): JSX.Element {
  const targetsQuery = useNutritionTargets(clientId)
  const setTargets = useSetNutritionTargets()

  const savedTargets = targetsQuery.data
  const saved = useMemo(() => savedTargets && targetsToDraft(savedTargets), [savedTargets])
  const draft = useServerDraft<TargetDraft>({
    key: `targets:${clientId}`,
    saved,
    refetch: async () => {
      const { data, isError } = await targetsQuery.refetch()
      return { isError, data: data && targetsToDraft(data) }
    },
    isSame: isSameText,
    keep: true,
  })
  const { value } = draft

  const handleSave = (): void => {
    if (!value) return
    const parsed: Partial<NutritionTargets> = {}
    for (const { key, label } of TARGET_FIELD_META) {
      const amount = parseTargetField(value[key])
      if (amount === undefined) {
        toast.error(`${label}: geçerli, negatif olmayan bir tam sayı girin ya da boş bırakın.`)
        return
      }
      parsed[key] = amount
    }

    void draft.save(() => setTargets.mutateAsync({ clientId, targets: parsed as NutritionTargets }))
  }

  return (
    <section aria-labelledby="nutrition-target-title" className="space-y-3">
      <h2 id="nutrition-target-title" className="text-20 font-bold text-fg">
        Günlük makro hedefi
      </h2>
      <p className="max-w-prose text-base text-fg-muted">
        Danışan gününü bu hedefe göre görür. Boş alan hedef yok demektir, 0 gerçek bir hedeftir.
      </p>
      <QueryState
        isLoading={targetsQuery.isLoading}
        // An earlier answer stays usable when a later refresh fails.
        isError={targetsQuery.isError && !value}
        error={targetsQuery.error}
        onRetry={() => void targetsQuery.refetch()}
        skeleton={<SkeletonText lines={2} />}
      >
        <div className="grid grid-cols-2 items-end gap-3 @xl:grid-cols-4">
          {TARGET_FIELD_META.map(({ key, label, placeholder }) => (
            <div key={key}>
              <label htmlFor={`nutrition-target-${key}`} className={fieldLabel}>
                {label}
              </label>
              <input
                id={`nutrition-target-${key}`}
                type="number"
                min={0}
                step={1}
                placeholder={placeholder}
                value={value?.[key] ?? ''}
                onChange={(e) => draft.change(() => ({ [key]: e.target.value }))}
                className={`${field} font-mono`}
              />
            </div>
          ))}
        </div>
      </QueryState>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={!value || setTargets.isPending}
          aria-busy={setTargets.isPending}
          className={buttonPrimary}
        >
          Hedefi kaydet
        </button>
        {draft.isDirty ? (
          <button
            type="button"
            onClick={draft.discard}
            disabled={setTargets.isPending}
            className={buttonOutline}
          >
            Vazgeç
          </button>
        ) : null}
        <p role="status" className="text-sm text-fg-muted">
          {draft.isDirty ? 'Kaydedilmemiş değişiklik var.' : ''}
        </p>
      </div>
    </section>
  )
}
