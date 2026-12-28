'use client'

import type { JSX } from 'react'
import { useState } from 'react'
import { toast } from 'sonner'

import {
  useNutritionTargets,
  useSetNutritionTargets,
  type NutritionTargets,
} from '@repo/api-client'

import { buttonPrimary, field, fieldLabel } from '@/components/ui'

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

/** Daily macro targets of one client. Only the coach can write them. */
export function CoachTargetEditor({ clientId }: { clientId: string }): JSX.Element {
  const targetsQuery = useNutritionTargets(clientId)
  const setTargets = useSetNutritionTargets()

  const serverTargets = targetsQuery.data
  const draftKey = `${clientId}:${targetsQuery.isFetched ? '1' : '0'}`
  const [loadedDraftKey, setLoadedDraftKey] = useState(draftKey)
  // `{} as NutritionTargets` KULLANILMAZ: `targetsToDraft` her alanı `=== null` ile
  // kontrol eder, `undefined` bu kontrolü GEÇMEZ ve `String(undefined)` = "undefined"
  // metnini kutulara yazardı (query henüz senkron olmadan önceki ilk render'da).
  const [draft, setDraft] = useState<TargetDraft>(() =>
    targetsToDraft({ kcal: null, protein_g: null, carb_g: null, fat_g: null })
  )
  if (draftKey !== loadedDraftKey) {
    setLoadedDraftKey(draftKey)
    setDraft(
      targetsToDraft(serverTargets ?? { kcal: null, protein_g: null, carb_g: null, fat_g: null })
    )
  }

  const handleSave = (): void => {
    const parsed: Partial<NutritionTargets> = {}
    for (const { key, label } of TARGET_FIELD_META) {
      const value = parseTargetField(draft[key])
      if (value === undefined) {
        toast.error(`${label}: geçerli, negatif olmayan bir tam sayı girin ya da boş bırakın.`)
        return
      }
      parsed[key] = value
    }

    setTargets.mutate({
      clientId,
      targets: parsed as NutritionTargets,
    })
  }

  return (
    <section aria-labelledby="nutrition-target-title" className="space-y-3">
      <h2 id="nutrition-target-title" className="text-20 font-bold text-fg">
        Günlük makro hedefi
      </h2>
      <p className="max-w-prose text-base text-fg-muted">
        Danışan gününü bu hedefe göre görür. Boş alan hedef yok demektir, 0 gerçek bir hedeftir.
      </p>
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
              value={draft[key]}
              onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }))}
              className={`${field} font-mono`}
            />
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={handleSave}
        disabled={setTargets.isPending}
        aria-busy={setTargets.isPending}
        className={buttonPrimary}
      >
        Hedefi kaydet
      </button>
    </section>
  )
}
