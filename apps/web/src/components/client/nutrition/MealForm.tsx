'use client'

// Adds a meal to the client's own log. The catalogue helper only fills in the calories.

import type { FormEvent, JSX } from 'react'
import { useState } from 'react'
import { toast } from 'sonner'

import { useCreateNutritionLog } from '@repo/api-client'
import { todayIsoDate } from '@repo/api-client/date'
import type { FoodItem } from '@repo/types'

import { TextField, buttonOutline, buttonPrimary } from '@/components/ui'

const MACROS = [
  { key: 'kcal', label: 'Kalori (kcal)' },
  { key: 'protein_g', label: 'Protein (g)' },
  { key: 'carb_g', label: 'Karbonhidrat (g)' },
  { key: 'fat_g', label: 'Yağ (g)' },
] as const

type MacroKey = (typeof MACROS)[number]['key']
type MacroText = Record<MacroKey, string>

const NO_MACROS: MacroText = { kcal: '', protein_g: '', carb_g: '', fat_g: '' }

/** Empty is `null` (not known, not 0); anything but a whole number from 0 up is `undefined`. */
function parseWhole(raw: string): number | null | undefined {
  const text = raw.trim()
  if (text === '') return null
  return /^\d+$/.test(text) ? Number(text) : undefined
}

export interface MealFormProps {
  clientId: string
  foods: readonly FoodItem[]
}

export function MealForm({ clientId, foods }: MealFormProps): JSX.Element {
  const createLog = useCreateNutritionLog()
  const [description, setDescription] = useState('')
  const [macros, setMacros] = useState<MacroText>(NO_MACROS)
  const [food, setFood] = useState('')
  const [grams, setGrams] = useState('100')
  const [isNameMissing, setIsNameMissing] = useState(false)
  const [invalidMacro, setInvalidMacro] = useState<MacroKey | null>(null)

  function handleCalculate(): void {
    const name = food.toLocaleLowerCase('tr-TR').trim()
    const match = foods.find((item) => item.name.toLocaleLowerCase('tr-TR') === name)
    const amount = parseWhole(grams)
    if (!match) {
      toast.error('Katalogda bu isimde bir besin yok. Listeden seç.')
      return
    }
    if (!amount) {
      toast.error('Kaç gram yediğini yaz.')
      return
    }
    setMacros((current) => ({
      ...current,
      kcal: String(Math.round((match.calories_per_100g * amount) / 100)),
    }))
    setDescription((current) => (current.trim() === '' ? `${match.name} ${amount} g` : current))
    setIsNameMissing(false)
  }

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    const text = description.trim()
    const invalid = MACROS.find(({ key }) => parseWhole(macros[key]) === undefined)
    setIsNameMissing(text === '')
    setInvalidMacro(invalid?.key ?? null)
    if (text === '' || invalid) return

    createLog.mutate(
      {
        clientId,
        description: text,
        kcal: parseWhole(macros.kcal) ?? null,
        protein_g: parseWhole(macros.protein_g) ?? null,
        carb_g: parseWhole(macros.carb_g) ?? null,
        fat_g: parseWhole(macros.fat_g) ?? null,
        // The user's own calendar day, sent on purpose: the database default is the UTC day,
        // which would file a meal after midnight under yesterday (`@repo/api-client/date`).
        log_date: todayIsoDate(),
      },
      {
        onSuccess: () => {
          setDescription('')
          setMacros(NO_MACROS)
          setFood('')
          setGrams('100')
        },
      }
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby="meal-form-title"
      className="space-y-4"
    >
      <h2 id="meal-form-title" className="text-20 font-bold text-fg">
        Öğün ekle
      </h2>
      <TextField
        id="meal-description"
        label="Ne yedin?"
        placeholder="Örn. ızgara tavuk ve pilav"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        error={isNameMissing ? 'Ne yediğini yaz.' : undefined}
      />
      <div className="grid grid-cols-2 gap-3 @md:grid-cols-4">
        {MACROS.map(({ key, label }) => (
          <TextField
            key={key}
            id={`meal-${key}`}
            label={label}
            inputMode="numeric"
            value={macros[key]}
            onChange={(event) =>
              setMacros((current) => ({ ...current, [key]: event.target.value }))
            }
            error={invalidMacro === key ? 'Tam sayı yaz.' : undefined}
          />
        ))}
      </div>
      <p className="text-sm text-fg-muted">Bilmediğin alanı boş bırakabilirsin.</p>
      <details>
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-base font-bold text-accent">
          Kaloriyi besinden hesapla
        </summary>
        <div className="mt-2 flex flex-wrap items-end gap-3">
          <TextField
            id="meal-food"
            label="Besin"
            list="meal-food-options"
            placeholder="Örn. yulaf"
            value={food}
            onChange={(event) => setFood(event.target.value)}
            className="min-w-48 flex-[2]"
          />
          <datalist id="meal-food-options">
            {foods.map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>
          <TextField
            id="meal-grams"
            label="Gram"
            inputMode="numeric"
            value={grams}
            onChange={(event) => setGrams(event.target.value)}
            className="min-w-24 flex-1"
          />
          <button type="button" onClick={handleCalculate} className={buttonOutline}>
            Hesapla
          </button>
        </div>
      </details>
      <button
        type="submit"
        disabled={createLog.isPending}
        aria-busy={createLog.isPending}
        className={`${buttonPrimary} max-sm:w-full`}
      >
        Öğünü ekle
      </button>
    </form>
  )
}
